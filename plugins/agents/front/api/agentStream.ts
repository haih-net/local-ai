import type { AgentActivityEvent, AgentStreamRequest } from './contracts'
import { requestGraphql } from '@local-ai/plugin-contracts/front'
import { createAgentEventSseParser } from './sseParser'

/** Параметры чтения потокового ответа агента. */
export interface AgentStreamOptions {
  /**
   * Прерывает только локальное чтение потока. Выполнение на сервере
   * продолжается, пока не придёт отдельная команда отмены.
   */
  readonly signal?: AbortSignal
  readonly onEvent: (event: AgentActivityEvent) => void
}

/** HTTP-ошибка запуска или подключения к потоку вызова. */
export class AgentStreamRequestError extends Error {
  readonly status: number

  /** Сохраняет статус ответа сервера для различения отсутствия вызова. */
  constructor(status: number, message: string) {
    super(message)
    this.name = 'AgentStreamRequestError'
    this.status = status
  }
}

/** Читает текст ошибки из HTTP-ответа сервера, если он содержит JSON. */
async function readResponseError(
  response: Response,
): Promise<string | undefined> {
  try {
    const payload: unknown = await response.json()

    if (typeof payload !== 'object' || payload === null) {
      return undefined
    }

    const record = payload as Record<string, unknown>

    if (typeof record.error === 'string') {
      return record.error
    }

    return undefined
  } catch {
    return undefined
  }
}

/** Разбирает SSE-ответ агента и передаёт события в обработчик окна. */
async function readAgentEventStream(
  response: Response,
  options: AgentStreamOptions,
): Promise<void> {
  if (!response.ok) {
    const detail = await readResponseError(response)

    throw new AgentStreamRequestError(
      response.status,
      detail ?? `Сервер агента вернул статус ${response.status}`,
    )
  }

  if (response.body === null) {
    throw new Error('Ответ сервера не содержит поток событий')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  const parser = createAgentEventSseParser(options.onEvent)

  try {
    while (true) {
      const { done, value } = await reader.read()

      if (done) {
        break
      }

      parser.push(decoder.decode(value, { stream: true }))
    }

    parser.push(decoder.decode())
    parser.finish()
  } finally {
    reader.releaseLock()
  }
}

/** Запускает сообщение через POST /agents/stream и читает его SSE-поток. */
export async function streamAgentMessage(
  request: AgentStreamRequest,
  options: AgentStreamOptions,
): Promise<void> {
  const response = await fetch('/agents/stream', {
    method: 'POST',
    headers: {
      accept: 'text/event-stream',
      'content-type': 'application/json',
    },
    body: JSON.stringify(request),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  })

  await readAgentEventStream(response, options)
}

/** Подключается к уже идущему вызову и догружает его журнал после sequence. */
export async function resumeAgentMessage(
  invocationId: string,
  afterSequence: number,
  options: AgentStreamOptions,
): Promise<void> {
  const query = new URLSearchParams({
    afterSequence: String(Math.max(0, afterSequence)),
  })

  const response = await fetch(
    `/agents/invocations/${encodeURIComponent(invocationId)}/stream?${query.toString()}`,
    {
      method: 'GET',
      headers: { accept: 'text/event-stream' },
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    },
  )

  await readAgentEventStream(response, options)
}

const CANCEL_AGENT_MESSAGE_MUTATION = `mutation CancelAgentMessage($invocationId: String!) {
  cancelAgentMessage(invocationId: $invocationId) {
    id
    status
  }
}`

interface CancelAgentMessageData {
  readonly cancelAgentMessage: {
    readonly status: string
  }
}

/** Отправляет отдельную команду отмены вызова и возвращает его статус. */
export async function cancelAgentMessage(
  invocationId: string,
): Promise<string> {
  const data = await requestGraphql<CancelAgentMessageData>(
    CANCEL_AGENT_MESSAGE_MUTATION,
    { invocationId },
  )

  return data.cancelAgentMessage.status.toLowerCase()
}
