import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  subscribeAgentActivity,
  type AgentActivityConnectionStatus,
} from '../api/activitySocket'
import type { AgentTaskView } from '../api/contracts'
import { fetchAgentTaskEvents, fetchAgentTasks } from '../api/tasks'
import {
  applyActivityEvent,
  applyTaskSnapshot as applyTaskToSnapshot,
  EMPTY_ACTIVITY_SNAPSHOT,
  hydrateActivitySnapshot,
  markStaleActivityRequests,
} from '../activity/activityModel'
import type { ActivitySnapshot } from '../activity/interfaces'
import { AgentActivityActionsContext } from './actionsContext'
import { AgentActivityContext } from './context'
import type {
  AgentActivityActionsValue,
  AgentActivityContextValue,
  AgentActivityProviderProps,
} from './interfaces'

/** Подписывает интерфейс на общий поток активности агентов и хранит снимок запросов. */
export const AgentActivityProvider: React.FC<AgentActivityProviderProps> = ({
  children,
}) => {
  const [snapshot, setSnapshot] = useState<ActivitySnapshot>(
    EMPTY_ACTIVITY_SNAPSHOT,
  )

  const [connectionStatus, setConnectionStatus] =
    useState<AgentActivityConnectionStatus>('connecting')

  const [hydrationError, setHydrationError] = useState<string>()

  const wasDisconnectedRef = useRef(false)
  const hydrationRef = useRef<AbortController | undefined>(undefined)

  /** Восстанавливает сохранённые задачи и их журнал через GraphQL runtime. */
  const hydrate = useCallback((): void => {
    hydrationRef.current?.abort()

    const controller = new AbortController()

    hydrationRef.current = controller

    void Promise.all([
      fetchAgentTasks(controller.signal),
      fetchAgentTaskEvents(controller.signal),
    ])
      .then(([tasks, events]) => {
        if (controller.signal.aborted) {
          return
        }
        setSnapshot((current) =>
          hydrateActivitySnapshot(current, tasks, events),
        )
        setHydrationError(undefined)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        setHydrationError(
          error instanceof Error
            ? error.message
            : 'Не удалось загрузить сохранённые задачи',
        )
      })
  }, [])

  useEffect(() => {
    hydrate()

    return () => {
      hydrationRef.current?.abort()
      hydrationRef.current = undefined
    }
  }, [hydrate])

  useEffect(() => {
    const unsubscribe = subscribeAgentActivity({
      onEvent: (event) => {
        setSnapshot((current) => applyActivityEvent(current, event))
      },
      onStatusChange: (status) => {
        if (status === 'disconnected') {
          wasDisconnectedRef.current = true
        } else if (status === 'connected' && wasDisconnectedRef.current) {
          wasDisconnectedRef.current = false
          setSnapshot((current) => markStaleActivityRequests(current))
          hydrate()
        }

        setConnectionStatus(status)
      },
    })

    return unsubscribe
  }, [hydrate])

  /** Применяет авторитетный снимок задачи, полученный от runtime. */
  const applyTaskSnapshot = useCallback((task: AgentTaskView): void => {
    setSnapshot((current) => applyTaskToSnapshot(current, task))
  }, [])

  const actions = useMemo<AgentActivityActionsValue>(
    () => ({ applyTaskSnapshot }),
    [applyTaskSnapshot],
  )

  const value = useMemo<AgentActivityContextValue>(
    () => ({
      ...actions,
      requests: snapshot.requests,
      connectionStatus,
      ...(hydrationError === undefined ? {} : { hydrationError }),
    }),
    [actions, connectionStatus, hydrationError, snapshot.requests],
  )

  return (
    <AgentActivityActionsContext.Provider value={actions}>
      <AgentActivityContext.Provider value={value}>
        {children}
      </AgentActivityContext.Provider>
    </AgentActivityActionsContext.Provider>
  )
}
