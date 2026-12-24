import { useCallback, useEffect, useRef, useState } from 'react'

import {
  cancelAgentMessage,
  streamAgentMessage,
} from '../../../api/agentStream'
import { createClientId } from '../../../api/clientId'
import type { AgentRequestResponsePayload } from '../../../api/contracts'
import {
  cancelAgentTask,
  continueAgentTask,
  respondAgentRequest,
} from '../../../api/tasks'
import type { ActivityRequest } from '../../../activity/interfaces'
import { useAgentActivity } from '../../../useAgentActivity'
import type { RequestActionsController } from '../interfaces'

/** Игнорирует события потока: таск-менеджер получает их через общий WebSocket. */
const ignoreStreamEvent = (): void => undefined

/** Выполняет действия над запросом через GraphQL и HTTP-контракт runtime. */
export const useRequestActions = (
  request: ActivityRequest,
): RequestActionsController => {
  const { applyTaskSnapshot } = useAgentActivity()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const mountedRef = useRef(true)
  const busyRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  /** Запускает одно действие карточки и показывает его ошибку пользователю. */
  const run = useCallback(
    (action: () => Promise<void>, fallbackMessage: string): void => {
      if (busyRef.current) {
        return
      }

      busyRef.current = true
      setPending(true)
      setError(undefined)

      void action()
        .catch((reason: unknown) => {
          if (!mountedRef.current) {
            return
          }
          setError(reason instanceof Error ? reason.message : fallbackMessage)
        })
        .finally(() => {
          busyRef.current = false
          if (mountedRef.current) {
            setPending(false)
          }
        })
    },
    [],
  )

  /** Отменяет задачу или прямой вызов через отдельную команду runtime. */
  const cancel = useCallback((): void => {
    if (request.source === 'task') {
      run(async () => {
        const task = await cancelAgentTask({
          clientRequestId: createClientId(),
          taskId: request.id,
        })

        applyTaskSnapshot(task)
      }, 'Не удалось отменить задачу')
      return
    }

    run(async () => {
      await cancelAgentMessage(request.id)
    }, 'Не удалось отменить запрос')
  }, [applyTaskSnapshot, request.id, request.source, run])

  /** Продолжает задачу новым сообщением через runtime. */
  const continueTask = useCallback(
    (rawPrompt: string): void => {
      const prompt = rawPrompt.trim()

      if (prompt.length === 0 || request.source !== 'task') {
        return
      }

      run(async () => {
        const task = await continueAgentTask({
          clientRequestId: createClientId(),
          taskId: request.id,
          prompt,
        })

        applyTaskSnapshot(task)
      }, 'Не удалось продолжить задачу')
    },
    [applyTaskSnapshot, request.id, request.source, run],
  )

  /** Отправляет новое сообщение в тот же тред прямого диалога. */
  const sendMessage = useCallback(
    (rawMessage: string): void => {
      const message = rawMessage.trim()
      const providerId = request.providerId

      if (
        message.length === 0 ||
        providerId === undefined ||
        request.source !== 'message'
      ) {
        return
      }

      const clientRequestId = createClientId()

      run(async () => {
        await streamAgentMessage(
          {
            providerId,
            conversationId: request.conversationId ?? clientRequestId,
            message,
            clientRequestId,
            ...(request.sessionId === undefined
              ? {}
              : { sessionId: request.sessionId }),
          },
          { onEvent: ignoreStreamEvent },
        )
      }, 'Не удалось отправить сообщение')
    },
    [
      request.conversationId,
      request.providerId,
      request.sessionId,
      request.source,
      run,
    ],
  )

  /** Передаёт ответ на ожидающий запрос подтверждения или ввода. */
  const respond = useCallback(
    (requestId: string, response: AgentRequestResponsePayload): void => {
      if (request.source !== 'task') {
        return
      }

      run(async () => {
        const task = await respondAgentRequest({
          clientRequestId: createClientId(),
          taskId: request.id,
          requestId,
          response,
        })

        applyTaskSnapshot(task)
      }, 'Не удалось передать ответ агенту')
    },
    [applyTaskSnapshot, request.id, request.source, run],
  )

  return {
    pending,
    ...(error === undefined ? {} : { error }),
    cancel,
    continueTask,
    sendMessage,
    respond,
  }
}
