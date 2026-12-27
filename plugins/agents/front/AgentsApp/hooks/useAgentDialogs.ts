import { useCallback, useEffect, useRef, useState } from 'react'

import { fetchAgentDialogs } from '../../api/agents'
import type { AgentDialogSummary } from '../../api/contracts'
import type {
  AgentsAppAgentDialogsController,
  AgentsAppAgentDialogsState,
} from '../interfaces'

/** Сравнивает диалоги по убыванию даты обновления, при равенстве — по id. */
function compareDialogs(
  left: AgentDialogSummary,
  right: AgentDialogSummary,
): number {
  if (left.updatedAt !== right.updatedAt) {
    return left.updatedAt < right.updatedAt ? 1 : -1
  }
  if (left.id === right.id) {
    return 0
  }
  return left.id < right.id ? -1 : 1
}

/** Загружает диалоги выбранного агента и сортирует их по дате обновления. */
export const useAgentDialogs = (
  agentId: string | undefined,
): AgentsAppAgentDialogsController => {
  const [state, setState] = useState<AgentsAppAgentDialogsState>({
    status: 'loading',
  })

  const [reloadToken, setReloadToken] = useState(0)
  const requestRef = useRef(0)

  useEffect(() => {
    if (agentId === undefined) {
      setState({ status: 'ready', dialogs: [] })
      return
    }

    const requestId = requestRef.current + 1
    requestRef.current = requestId
    setState({ status: 'loading' })

    void fetchAgentDialogs(agentId)
      .then((dialogs) => {
        if (requestRef.current !== requestId) {
          return
        }
        setState({
          status: 'ready',
          dialogs: [...dialogs].sort(compareDialogs),
        })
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
