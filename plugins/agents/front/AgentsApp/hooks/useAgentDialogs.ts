import { useCallback, useEffect, useRef, useState } from 'react'

import { AGENT_DIALOGS_PAGE_LIMIT, fetchAgentDialogs } from '../../api/agents'
import type { AgentDialogSort } from '../../api/contracts'
import type {
  AgentsAppAgentDialogsController,
  AgentsAppAgentDialogsState,
} from '../interfaces'

/** Сортировка диалогов окна «Агенты»: явная, чтобы ядро не выбирало её само. */
const AGENTS_DIALOGS_SORT: AgentDialogSort = {
  field: 'UPDATED_AT',
  direction: 'DESC',
}

/** Загружает диалоги выбранного агента с явной сортировкой по дате обновления. */
export const useAgentDialogs = (
  agentId: string | undefined,
): AgentsAppAgentDialogsController => {
  const [state, setState] = useState<AgentsAppAgentDialogsState>({
    status: 'loading',
  })

  const [reloadToken, setReloadToken] = useState(0)
  const requestRef = useRef(0)

  useEffect(() => {
    const requestId = requestRef.current + 1
    requestRef.current = requestId

    if (agentId === undefined) {
      setState({ status: 'ready', dialogs: [] })
      return
    }

    setState({ status: 'loading' })

    void fetchAgentDialogs(agentId, AGENTS_DIALOGS_SORT, {
      limit: AGENT_DIALOGS_PAGE_LIMIT,
      offset: 0,
    })
      .then((dialogs) => {
        if (requestRef.current !== requestId) {
          return
        }
        setState({ status: 'ready', dialogs })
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
              : 'Не удалось загрузить диалоги агента',
        })
      })
  }, [agentId, reloadToken])

  /** Повторяет запрос диалогов выбранного агента. */
  const reload = useCallback((): void => {
    setReloadToken((current) => current + 1)
  }, [])

  return { state, reload }
}
