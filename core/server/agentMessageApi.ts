import type { RequestHandler, Response } from 'express'
import { GraphQLError } from 'graphql'

import type { AgentMessageRuntime } from '../agents/AgentMessageRuntime'
import type { AgentJsonValue } from '../agents/contracts'
import type {
  AgentActivityEvent,
  SendAgentMessageCommand,
} from '../agents/messageContracts'
import { resolveAgentAddress, type AgentAddressSource } from './agentAddress'

/** Публичное тело `POST /agents/stream`: адресат задаётся агентом, не провайдером. */
type AgentMessageStreamRequest = Omit<SendAgentMessageCommand, 'providerId'> & {
  readonly agentId: string
}

/** Проверяет JSON-тело потокового запроса до открытия SSE-ответа. */
function parseMessageBody(
  value: unknown,
): AgentMessageStreamRequest | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined
  }
  const body = value as Record<string, unknown>
  if (
    typeof body.agentId !== 'string' ||
    body.agentId.trim().length === 0 ||
    typeof body.message !== 'string' ||
    body.message.trim().length === 0
  ) {
    return undefined
  }
  if (
    (body.clientRequestId !== undefined &&
      typeof body.clientRequestId !== 'string') ||
    (body.conversationId !== undefined &&
      typeof body.conversationId !== 'string') ||
    (body.sessionId !== undefined && typeof body.sessionId !== 'string')
  ) {
    return undefined
  }
  if (
    body.config !== undefined &&
    (typeof body.config !== 'object' ||
      body.config === null ||
      Array.isArray(body.config))
  ) {
    return undefined
  }
  if (
    body.debugRequests !== undefined &&
    typeof body.debugRequests !== 'boolean'
  ) {
    return undefined
  }

  return {
    agentId: body.agentId,
    message: body.message,
    ...(body.clientRequestId === undefined
      ? {}
      : { clientRequestId: body.clientRequestId }),
    ...(body.conversationId === undefined
      ? {}
      : { conversationId: body.conversationId }),
    ...(body.sessionId === undefined ? {} : { sessionId: body.sessionId }),
    ...(body.config === undefined
      ? {}
      : {
          config: body.config as Readonly<Record<string, AgentJsonValue>>,
        }),
    ...(body.debugRequests === undefined
      ? {}
      : { debugRequests: body.debugRequests }),
  }
}

/** Читает неотрицательную позицию журнала из query-параметра. */
function parseAfterSequence(value: unknown): number | undefined {
  if (value === undefined) {
    return 0
  }
  if (typeof value !== 'string' || value.trim().length === 0) {
    return undefined
  }
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined
}

/** Переводит внутреннее событие в публичный JSON: наружу отдаётся `agentId`, не `providerId`. */
function publicActivityEventJson(event: AgentActivityEvent): string {
  const { providerId, ...rest } = event
  return JSON.stringify(
    providerId === undefined ? rest : { ...rest, agentId: providerId },
  )
}

/** Записывает одно событие агента в открытый SSE-поток. */
function writeSseEvent(response: Response, event: AgentActivityEvent): void {
  if (response.writableEnded || response.destroyed) {
    return
  }
  response.write(
    `event: ${event.type}\ndata: ${publicActivityEventJson(event)}\n\n`,
  )
}

/** Открывает SSE-ответ и возвращает функцию очистки локального наблюдения. */
function openSseResponse(response: Response): () => void {
  response.status(200).set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    Connection: 'keep-alive',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no',
  })
  response.flushHeaders()

  const heartbeat = setInterval(() => {
    if (!response.writableEnded && !response.destroyed) {
      response.write(': keepalive\n\n')
    }
  }, 15_000)

  heartbeat.unref()

  return () => clearInterval(heartbeat)
}

/** Отдаёт журнал вызова в SSE и не отменяет его при закрытии соединения. */
async function streamInvocation(
  runtime: AgentMessageRuntime,
  response: Response,
  invocationId: string,
  afterSequence: number,
): Promise<void> {
  const clearHeartbeat = openSseResponse(response)
  const closeSignal = new AbortController()
  const onClose = (): void => closeSignal.abort()
  response.on('close', onClose)

  try {
    for await (const event of runtime.subscribe(invocationId, {
      afterSequence,
      closeSignal: closeSignal.signal,
    })) {
      if (response.writableEnded || response.destroyed) {
        break
      }
      writeSseEvent(response, event)
    }
  } catch (error) {
    if (!closeSignal.signal.aborted) {
      const invocation = runtime.getInvocation(invocationId)
      writeSseEvent(response, {
        sequence: 0,
        source: 'message',
        type: 'message.failed',
        ...(invocation === undefined
          ? {}
          : {
              providerId: invocation.providerId,
              conversationId: invocation.conversationId,
            }),
        invocationId,
        payload: {
          code: 'adapter_error',
          message:
            error instanceof Error
              ? error.message
              : 'Не удалось прочитать поток вызова',
        },
        createdAt: new Date().toISOString(),
      })
    }
  } finally {
    response.off('close', onClose)
    clearHeartbeat()
    if (!response.writableEnded) {
      response.end()
    }
  }
}

/** Запускает сообщение в памяти сервера и отдаёт SSE-поток его событий. */
export function createAgentMessageStreamHandler(
  runtime: AgentMessageRuntime,
  agents: AgentAddressSource,
): RequestHandler {
  return async (request, response) => {
    const parsed = parseMessageBody(request.body)
    if (parsed === undefined) {
      response.status(400).json({
        error: 'Ожидаются agentId, message и корректные необязательные поля',
      })
      return
    }

    try {
      const { agentId, ...command } = parsed
      const providerId = await resolveAgentAddress(agents, agentId)
      const invocation = runtime.start({ ...command, providerId })
      await streamInvocation(runtime, response, invocation.id, 0)
    } catch (error) {
      if (!response.headersSent) {
        response
          .status(
            error instanceof GraphQLError &&
              error.extensions.code === 'not_found'
              ? 404
              : 500,
          )
          .json({
            error:
              error instanceof Error
                ? error.message
                : 'Не удалось запустить сообщение',
          })
      } else if (!response.writableEnded) {
        response.end()
      }
    }
  }
}

/** Подключает клиента к уже идущему вызову с дозагрузкой журнала по sequence. */
export function createAgentInvocationStreamHandler(
  runtime: AgentMessageRuntime,
): RequestHandler {
  return async (request, response) => {
    const invocationId = request.params.invocationId
    if (typeof invocationId !== 'string' || invocationId.length === 0) {
      response.status(400).json({ error: 'Не указан идентификатор вызова' })
      return
    }

    const afterSequence = parseAfterSequence(request.query.afterSequence)
    if (afterSequence === undefined) {
      response
        .status(400)
        .json({ error: 'afterSequence должен быть неотрицательным целым' })
      return
    }

    if (runtime.getInvocation(invocationId) === undefined) {
      response.status(404).json({ error: 'Вызов сообщения не найден' })
      return
    }

    await streamInvocation(runtime, response, invocationId, afterSequence)
  }
}
