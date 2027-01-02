import { useCallback, useEffect, useRef, useState } from 'react'

import { AGENT_LIST_CHANGED_EVENT } from '@local-ai/plugin-contracts/front'

import { fetchAgents } from '../../api/agents'
import type {
  ThreadsAppAgentsController,
  ThreadsAppAgentsState,
} from '../interfaces'

/** Загружает справочник агентов для выбора в окне «Треды» и следит за его изменениями. */
export const useThreadsAgents = (): ThreadsAppAgentsController => {
  const [state, setState] = useState<ThreadsAppAgentsState>({
    status: 'loading',
  })

  const requestRef = useRef(0)

  /** Загружает актуальный список агентов, игнорируя устаревшие ответы. */
  const reload = useCallback((): void => {
    const requestId = requestRef.current + 1
    requestRef.current = requestId

    void fetchAgents()
      .then((agents) => {
        if (requestRef.current !== requestId) {
          return
        }
        setState({ status: 'ready', agents })
      })
      .catch((reason: unknown) => {
        if (requestRef.current !== requestId) {
          return
        }
        setState({
          status: 'error',
          message:
            reason instanceof Error
              ? reason.message
              : 'Не удалось загрузить список агентов',
        })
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

  return { state, reload }
}
