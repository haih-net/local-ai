import { useCallback, useEffect, useRef, useState } from 'react'

import {
  AgentStreamRequestError,
  cancelAgentMessage,
  resumeAgentMessage,
  streamAgentMessage,
} from '../../api/agentStream'
import { createClientId } from '../../api/clientId'
import type {
  AgentActivityEvent,
  AgentStreamRequest,
} from '../../api/contracts'
import { readJsonString } from '../../api/payload'
import { readTokenUsagePayload } from '../../usage'
import type { AgentContextView } from '../../usage'
import { applyStreamEventToTurn, createMainAgentTurn } from '../chatModel'
import type { AgentChatController, MainAgentTurn } from '../interfaces'
import {
  clearStoredActiveInvocation,
  getStoredActiveInvocation,
  getStoredSessionId,
  storeActiveInvocation,
  storeSessionId,
} from '../storage'

interface ActiveStream {
  readonly turnId: string
  readonly invocationId: string
  readonly agentId: string
  readonly controller: AbortController
}

/** Ведёт реплики окна и восстанавливает наблюдение за вызовом после перезагрузки. */
export const useAgentChat = (
  providerId: string | undefined,
): AgentChatController => {
  const [turns, setTurns] = useState<readonly MainAgentTurn[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [context, setContext] = useState<AgentContextView | undefined>(
    undefined,
  )

  const conversationIdRef = useRef<string>(createClientId())
  const sessionIdRef = useRef<string | undefined>(undefined)
  const activeStreamRef = useRef<ActiveStream | undefined>(undefined)
  const isStreamingRef = useRef(false)
  const mountedRef = useRef(true)

  /** Обновляет только указанный ход, не затрагивая остальные реплики окна. */
  const updateTurn = useCallback(
    (turnId: string, update: (turn: MainAgentTurn) => MainAgentTurn): void => {
      setTurns((current) =>
        current.map((turn) => (turn.id === turnId ? update(turn) : turn)),
      )
    },
    [],
  )

  /** Читает поток вызова, сохраняя выполнение на сервере при разрыве связи. */
  const followInvocation = useCallback(
    (input: {
      readonly agentId: string
      readonly invocationId: string
      readonly turnId: string
      readonly afterSequence: number
      readonly startRequest?: AgentStreamRequest
    }): void => {
      const controller = new AbortController()
      const stream: ActiveStream = {
        agentId: input.agentId,
        turnId: input.turnId,
        invocationId: input.invocationId,
        controller,
      }

      let terminalEventReceived = false

      activeStreamRef.current = stream
      isStreamingRef.current = true
      if (mountedRef.current) {
        setIsStreaming(true)
      }

      /** Применяет событие к ходу и запоминает sessionId треда. */
      const handleEvent = (event: AgentActivityEvent): void => {
        if (
          event.type === 'session.changed' ||
          event.type === 'message.completed'
        ) {
          const sessionId = readJsonString(event.payload, 'sessionId')

          if (sessionId !== undefined) {
            sessionIdRef.current = sessionId
            storeSessionId(input.agentId, sessionId)
          }
        }

        if (
          event.type === 'message.completed' ||
          event.type === 'message.failed'
        ) {
          terminalEventReceived = true
          clearStoredActiveInvocation(input.agentId)
        }

        if (mountedRef.current) {
          if (event.type === 'token.usage') {
            const payload = readTokenUsagePayload(event.payload)

            if (payload !== undefined) {
              setContext(payload.context)
            }
          }

          updateTurn(input.turnId, (turn) =>
            applyStreamEventToTurn(turn, event),
          )
        }
      }

      const source =
        input.startRequest === undefined
          ? resumeAgentMessage(input.invocationId, input.afterSequence, {
              signal: controller.signal,
              onEvent: handleEvent,
            })
          : streamAgentMessage(input.startRequest, {
              signal: controller.signal,
              onEvent: handleEvent,
            })

      void source
        .then(() => {
          if (
            !terminalEventReceived &&
            !controller.signal.aborted &&
            mountedRef.current
          ) {
            updateTurn(input.turnId, (turn) =>
              turn.status === 'streaming'
                ? {
                    ...turn,
                    status: 'failed',
                    error: {
                      code: 'connection_error',
                      message: 'Поток ответа завершился без результата',
                    },
                  }
                : turn,
            )
          }
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) {
            return
          }
          if (
            error instanceof AgentStreamRequestError &&
            error.status === 404
          ) {
            clearStoredActiveInvocation(input.agentId)
          }
          if (!mountedRef.current) {
            return
          }

          updateTurn(input.turnId, (turn) =>
            turn.status === 'streaming'
              ? {
                  ...turn,
                  status: 'failed',
                  error: {
                    code: 'connection_error',
                    message:
                      error instanceof TypeError
                        ? 'Нет связи с сервером'
                        : error instanceof Error
                          ? error.message
                          : 'Не удалось получить ответ агента',
                  },
                }
              : turn,
          )
        })
        .finally(() => {
          if (activeStreamRef.current?.controller !== controller) {
            return
          }
          activeStreamRef.current = undefined
          isStreamingRef.current = false
          if (mountedRef.current) {
            setIsStreaming(false)
          }
        })
    },
    [updateTurn],
  )

  /** Освобождает окно при смене агента и не отменяет серверный вызов. */
  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
      activeStreamRef.current?.controller.abort()
      activeStreamRef.current = undefined
      isStreamingRef.current = false
    }
  }, [providerId])

  /** Восстанавливает наблюдение за активным вызовом выбранного агента. */
  useEffect(() => {
    setTurns([])
    setContext(undefined)
    conversationIdRef.current = createClientId()
    sessionIdRef.current =
      providerId === undefined ? undefined : getStoredSessionId(providerId)

    if (providerId === undefined) {
      return
    }

    const stored = getStoredActiveInvocation(providerId)

    if (stored !== undefined) {
      conversationIdRef.current = stored.conversationId
      if (stored.sessionId !== undefined) {
        sessionIdRef.current = stored.sessionId
      }
      setTurns((current) =>
        current.some((turn) => turn.id === stored.turnId)
          ? current
          : [...current, createMainAgentTurn(stored.turnId, stored.prompt)],
      )
      followInvocation({
        agentId: providerId,
        invocationId: stored.turnId,
        turnId: stored.turnId,
        afterSequence: 0,
      })
    }
  }, [followInvocation, providerId])

  /** Просит сервер отменить активный вызов отдельной командой. */
  const stop = useCallback((): void => {
    const active = activeStreamRef.current
    if (active === undefined) {
      return
    }

    void cancelAgentMessage(active.invocationId)
      .then((status) => {
        if (status !== 'cancelled' && status !== 'failed') {
          return
        }
        clearStoredActiveInvocation(active.agentId)
        if (!mountedRef.current) {
          return
        }
        updateTurn(active.turnId, (turn) =>
          turn.status === 'streaming'
            ? {
                ...turn,
                status: status === 'cancelled' ? 'cancelled' : 'failed',
                ...(status === 'failed'
                  ? {
                      error: {
                        code: 'cancelled',
                        message: 'Не удалось подтвердить отмену вызова',
                      },
                    }
                  : {}),
              }
            : turn,
        )
      })
      .catch((error: unknown) => {
        if (!mountedRef.current) {
          return
        }
        updateTurn(active.turnId, (turn) =>
          turn.status === 'streaming'
            ? {
                ...turn,
                status: 'failed',
                error: {
                  code: 'connection_error',
                  message:
                    error instanceof Error
                      ? error.message
                      : 'Не удалось отправить команду отмены',
                },
              }
            : turn,
        )
      })
  }, [updateTurn])

  /** Запускает сообщение и читает его поток, не связывая жизнь вызова с окном. */
  const send = useCallback(
    (rawMessage: string): void => {
      const message = rawMessage.trim()

      if (
        message.length === 0 ||
        providerId === undefined ||
        isStreamingRef.current
      ) {
        return
      }

      const turnId = createClientId()
      const conversationId = conversationIdRef.current
      const request: AgentStreamRequest = {
        providerId,
        conversationId,
        message,
        clientRequestId: turnId,
        ...(sessionIdRef.current === undefined
          ? {}
          : { sessionId: sessionIdRef.current }),
      }

      storeActiveInvocation(providerId, {
        turnId,
        providerId,
        conversationId,
        prompt: message,
        ...(sessionIdRef.current === undefined
          ? {}
          : { sessionId: sessionIdRef.current }),
      })
      setTurns((current) => [...current, createMainAgentTurn(turnId, message)])
      followInvocation({
        agentId: providerId,
        invocationId: turnId,
        turnId,
        afterSequence: 0,
        startRequest: request,
      })
    },
    [followInvocation, providerId],
  )

  return { turns, isStreaming, context, send, stop }
}
