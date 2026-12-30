import { useCallback, useEffect, useRef, useState } from 'react'

import { AGENT_LIST_CHANGED_EVENT } from '@local-ai/plugin-contracts/front'

import { fetchAgents } from '../../api/agents'
import type { AgentSummary } from '../../api/contracts'
import type { AgentDirectory } from '../interfaces'

/** Загружает список агентов для подписей карточек и формы новой задачи. */
export const useAgentDirectory = (enabled = true): AgentDirectory => {
  const [agents, setAgents] = useState<readonly AgentSummary[]>([])
  const [error, setError] = useState<string>()

  const requestRef = useRef(0)

  /** Загружает актуальный список агентов, игнорируя устаревшие ответы. */
  const reload = useCallback((): void => {
    const requestId = requestRef.current + 1
    requestRef.current = requestId

    void fetchAgents()
      .then((list) => {
        if (requestRef.current !== requestId) {
          return
        }
        setAgents(list)
        setError(undefined)
      })
      .catch((reason: unknown) => {
        if (requestRef.current !== requestId) {
          return
        }
        setError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось загрузить список агентов',
        )
      })
  }, [])

  useEffect(() => {
    if (!enabled) {
      return
    }

    reload()
  }, [enabled, reload])

  useEffect(() => {
    if (!enabled) {
      return
    }

    window.addEventListener(AGENT_LIST_CHANGED_EVENT, reload)

    return () => {
      window.removeEventListener(AGENT_LIST_CHANGED_EVENT, reload)
    }
  }, [enabled, reload])

  return { agents, ...(error === undefined ? {} : { error }) }
}
