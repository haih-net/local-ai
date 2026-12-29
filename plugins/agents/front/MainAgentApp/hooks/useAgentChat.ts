import { useCallback, useEffect, useRef, useState } from 'react'

import { fetchAgentDialog } from '../../api/agents'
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
import {
  applyStreamEventToTurn,
  createHistoryTurns,
  createMainAgentTurn,
} from '../chatModel'
import type {
  AgentChatController,
  MainAgentHistoryState,
  MainAgentTurn,
} from '../interfaces'
import {
  clearStoredActiveInvocation,
  clearStoredSessionId,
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

/** Ведёт реплики окна, историю выбранного диалога и восстанавливает активный вызов. */
export const useAgentChat = (
  agentId: string | undefined,
  dialogId?: string,
  newDialogId?: string,
): AgentChatController => {
  const [turns, setTurns] = useState<readonly MainAgentTurn[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [context, setContext] = useState<AgentContextView | undefined>(
    undefined,
  )

  const [history, setHistory] = useState<MainAgentHistoryState>({
    status: 'ready',
  })

  const [historyReloadToken, setHistoryReloadToken] = useState(0)
  const [sessionId, setSessionId] = useState<string | undefined>(undefined)
  const [debugRequests, setDebugRequestsState] = useState(false)

  const conversationIdRef = useRef<string>(createClientId())
  const sessionIdRef = useRef<string | undefined>(undefined)
  const debugRequestsRef = useRef(false)
  const activeStreamRef = useRef<ActiveStream | undefined>(undefined)
  const isStreamingRef = useRef(false)
  const mountedRef = useRef(true)
  const historyRequestRef = useRef(0)
  const historyStatusRef = useRef<MainAgentHistoryState['status']>('ready')
  const previousTargetRef = useRef<{
    readonly agentId?: string
    readonly dialogId?: string
    readonly newDialogId?: string
  }>({})

  /** Обновляет состояние истории и его синхронное зеркало для отправки сообщений. */
  const updateHistory = useCallback((next: MainAgentHistoryState): void => {
    historyStatusRef.current = next.status
    setHistory(next)
  }, [])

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

          if (sessionId !== undefined && sessionId !== sessionIdRef.current) {
            sessionIdRef.current = sessionId
            storeSessionId(input.agentId, sessionId)
            if (mountedRef.current) {
              setSessionId(sessionId)
            }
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
  }, [agentId])

  /** Загружает историю диалога, начинает новый тред или продолжает активный. */
  useEffect(() => {
    historyRequestRef.current += 1
    const requestId = historyRequestRef.current

    const previous = previousTargetRef.current
    previousTargetRef.current = { agentId, dialogId, newDialogId }
    const isSameTarget =
      previous.agentId === agentId &&
      previous.dialogId?.trim() === dialogId?.trim() &&
      previous.newDialogId?.trim() === newDialogId?.trim()

    /** Сбрасывает окно к пустому диалогу и прерывает локальное чтение потока. */
    const resetChat = (): void => {
      activeStreamRef.current?.controller.abort()
      activeStreamRef.current = undefined
      isStreamingRef.current = false
      setIsStreaming(false)
      setTurns([])
      setContext(undefined)
      conversationIdRef.current = createClientId()
    }

    /** Сбрасывает локальный флаг отладки при смене агента, диалога или нового диалога. */
    const resetDebugRequests = (): void => {
      debugRequestsRef.current = false
      setDebugRequestsState(false)
    }

    if (agentId === undefined) {
      resetChat()
      resetDebugRequests()
      sessionIdRef.current = undefined
      setSessionId(undefined)
      updateHistory({ status: 'ready' })
      return
    }

    const normalizedNewDialogId = newDialogId?.trim()
    const newDialogRequested =
      normalizedNewDialogId !== undefined &&
      normalizedNewDialogId.length > 0 &&
      normalizedNewDialogId !== previous.newDialogId?.trim()

    if (newDialogRequested) {
      resetChat()
      resetDebugRequests()
      clearStoredSessionId(agentId)
      clearStoredActiveInvocation(agentId)
      sessionIdRef.current = undefined
      setSessionId(undefined)
      updateHistory({ status: 'ready' })
      return
    }

    const normalizedDialogId = dialogId?.trim()

    if (normalizedDialogId !== undefined && normalizedDialogId.length > 0) {
      if (!isSameTarget) {
        resetChat()
        resetDebugRequests()
      }
      sessionIdRef.current = normalizedDialogId
      setSessionId(normalizedDialogId)
      storeSessionId(agentId, normalizedDialogId)
      updateHistory({ status: 'loading' })

      void fetchAgentDialog(agentId, normalizedDialogId)
        .then((dialog) => {
          if (historyRequestRef.current !== requestId || !mountedRef.current) {
            return
          }
          setTurns(createHistoryTurns(dialog.messages))
          const warning = dialog.warning ?? undefined
          updateHistory(
            warning === undefined || warning.trim().length === 0
              ? { status: 'ready' }
              : { status: 'ready', warning },
          )
        })
        .catch((reason: unknown) => {
          if (historyRequestRef.current !== requestId || !mountedRef.current) {
            return
          }
          updateHistory({
            status: 'error',
            message:
              reason instanceof Error
                ? reason.message
                : 'Не удалось загрузить историю диалога',
          })
        })
      return
    }

    // Переоткрытие окна того же агента без sessionId оставляет текущий диалог.
    if (previous.agentId === agentId) {
      return
    }

    resetChat()
    resetDebugRequests()
    sessionIdRef.current = getStoredSessionId(agentId)
    setSessionId(sessionIdRef.current)
    updateHistory({ status: 'ready' })

    const stored = getStoredActiveInvocation(agentId)

    if (stored !== undefined) {
      conversationIdRef.current = stored.conversationId
      if (stored.sessionId !== undefined) {
        sessionIdRef.current = stored.sessionId
        setSessionId(stored.sessionId)
      }
      setTurns([createMainAgentTurn(stored.turnId, stored.prompt)])
      followInvocation({
        agentId,
        invocationId: stored.turnId,
        turnId: stored.turnId,
        afterSequence: 0,
      })
    }
  }, [
    agentId,
    dialogId,
    newDialogId,
    followInvocation,
    historyReloadToken,
    updateHistory,
  ])

  /** Повторяет загрузку истории открытого диалога. */
  const retryHistory = useCallback((): void => {
    setHistoryReloadToken((current) => current + 1)
  }, [])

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

  /** Переключает локальный флаг отладки запросов в окне диалога. */
  const setDebugRequests = useCallback((enabled: boolean): void => {
    debugRequestsRef.current = enabled
    setDebugRequestsState(enabled)
  }, [])

  /** Запускает сообщение и читает его поток, не связывая жизнь вызова с окном. */
  const send = useCallback(
    (rawMessage: string): void => {
      const message = rawMessage.trim()

      if (
        message.length === 0 ||
        agentId === undefined ||
        isStreamingRef.current ||
        historyStatusRef.current !== 'ready'
      ) {
        return
      }

      const turnId = createClientId()
      const conversationId = conversationIdRef.current
      const request: AgentStreamRequest = {
        agentId,
        conversationId,
        message,
        clientRequestId: turnId,
        debugRequests: debugRequestsRef.current,
        ...(sessionIdRef.current === undefined
          ? {}
          : { sessionId: sessionIdRef.current }),
      }

      storeActiveInvocation(agentId, {
        turnId,
        agentId,
        conversationId,
        prompt: message,
        ...(sessionIdRef.current === undefined
          ? {}
          : { sessionId: sessionIdRef.current }),
      })
      setTurns((current) => [...current, createMainAgentTurn(turnId, message)])
      followInvocation({
        agentId,
        invocationId: turnId,
        turnId,
        afterSequence: 0,
        startRequest: request,
      })
    },
    [followInvocation, agentId],
  )

  return {
    history,
    isStreaming,
    context,
    debugRequests,
    retryHistory,
    send,
    sessionId,
    setDebugRequests,
    stop,
    turns,
  }
}
