import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { AGENT_LIST_CHANGED_EVENT } from '@local-ai/plugin-contracts/front'

import { fetchAgents } from '../../api/agents'
import type { AgentSummary } from '../../api/contracts'
import type {
  MainAgentSelectionController,
  MainAgentSelectionState,
} from '../interfaces'
import { isOnboardingDismissed, storeOnboardingDismissed } from '../storage'

/** Загружает агентов и выбирает явно открытого или первого агента. */
export const useMainAgentSelection = (
  requestedAgentId: string | undefined,
): MainAgentSelectionController => {
  const [agents, setAgents] = useState<readonly AgentSummary[]>()
  const [error, setError] = useState<string>()
  const [forcedAgent, setForcedAgent] = useState<AgentSummary>()
  const [dismissed, setDismissed] = useState<boolean>(() =>
    isOnboardingDismissed(),
  )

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
    reload()
  }, [reload])

  useEffect(() => {
    window.addEventListener(AGENT_LIST_CHANGED_EVENT, reload)

    return () => {
      window.removeEventListener(AGENT_LIST_CHANGED_EVENT, reload)
    }
  }, [reload])

  /** Запоминает отказ от автоподсказки и обновляет состояние окна. */
  const dismissOnboarding = useCallback((): void => {
    storeOnboardingDismissed()
    setDismissed(true)
  }, [])

  /** Делает только что созданного агента выбранным без ожидания перезагрузки. */
  const selectAgent = useCallback((agent: AgentSummary): void => {
    setForcedAgent(agent)
    setAgents((current) => {
      if (current === undefined) {
        return [agent]
      }
      return [
        ...current.filter((candidate) => candidate.id !== agent.id),
        agent,
      ]
    })
  }, [])

  const state = useMemo<MainAgentSelectionState>(() => {
    if (agents === undefined) {
      return error === undefined
        ? { status: 'loading' }
        : { status: 'error', message: error }
    }

    if (requestedAgentId !== undefined) {
      const found =
        agents.find((agent) => agent.id === requestedAgentId) ??
        (forcedAgent?.id === requestedAgentId ? forcedAgent : undefined)

      return found === undefined
        ? { status: 'missing', agentId: requestedAgentId }
        : { status: 'ready', agent: found }
    }

    const first = agents[0] ?? forcedAgent

    return first === undefined
      ? { status: 'no-agents', dismissed }
      : { status: 'ready', agent: first }
  }, [agents, dismissed, error, forcedAgent, requestedAgentId])

  return { state, reload, dismissOnboarding, selectAgent }
}
