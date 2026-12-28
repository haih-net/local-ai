import { useCallback, useEffect, useState } from 'react'

import { fetchAgentDialogInferenceRequests } from '../../api/agents'
import type { ModelRequestsController, ModelRequestsState } from '../interfaces'

/** Сколько последних запросов диалога загружать для окна просмотра. */
const INFERENCE_REQUESTS_LIMIT = 20

/** Загружает полные запросы диалога к модели при открытии окна. */
export const useAgentDialogInferenceRequests = (
  agentId: string | undefined,
  dialogId: string | undefined,
): ModelRequestsController => {
  const [state, setState] = useState<ModelRequestsState>({
    status: 'loading',
  })

  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (
      agentId === undefined ||
      dialogId === undefined ||
      dialogId.trim().length === 0
    ) {
      setState({ status: 'ready', requests: [] })
      return undefined
    }

    const controller = new AbortController()
    let active = true

    setState({ status: 'loading' })
    void fetchAgentDialogInferenceRequests(
      agentId,
      dialogId,
      INFERENCE_REQUESTS_LIMIT,
      controller.signal,
    )
      .then((requests) => {
        if (!active) {
          return
        }
        setState({ status: 'ready', requests })
      })
      .catch((reason: unknown) => {
        if (!active) {
          return
        }
        setState({
          status: 'error',
          message:
            reason instanceof Error
              ? reason.message
              : 'Не удалось загрузить запросы к модели',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [agentId, dialogId, reloadToken])

  /** Повторяет загрузку списка запросов после ошибки или вручную. */
  const retry = useCallback((): void => {
    setReloadToken((current) => current + 1)
  }, [])

  return { state, retry }
}
