import { useCallback, useEffect, useRef, useState } from 'react'

import { AGENT_DIALOGS_PAGE_LIMIT, fetchAgentDialogs } from '../../api/agents'
import type { AgentDialogSort, AgentDialogSummary } from '../../api/contracts'
import type {
  ThreadsAppThreadsController,
  ThreadsAppThreadsState,
} from '../interfaces'

/** Превращает ошибку запроса в текст для состояния окна. */
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error ? reason.message : fallback

/** Загружает треды страницами: с фильтром по агенту или общую ленту всех тредов. */
export const useThreads = (
  agentId: string | undefined,
  sort: AgentDialogSort,
): ThreadsAppThreadsController => {
  const [state, setState] = useState<ThreadsAppThreadsState>({
    status: 'loading',
  })

  const [reloadToken, setReloadToken] = useState(0)
  const requestRef = useRef(0)
  const offsetRef = useRef(0)

  useEffect(() => {
    const requestId = requestRef.current + 1
    requestRef.current = requestId
    offsetRef.current = 0

    setState({ status: 'loading' })

    void fetchAgentDialogs(
      agentId,
      { field: sort.field, direction: sort.direction },
      { limit: AGENT_DIALOGS_PAGE_LIMIT, offset: 0 },
    )
      .then((threads) => {
        if (requestRef.current !== requestId) {
          return
        }
        offsetRef.current = threads.length
        setState({
          status: 'ready',
          threads,
          hasMore: threads.length >= AGENT_DIALOGS_PAGE_LIMIT,
          isLoadingMore: false,
        })
      })
      .catch((reason: unknown) => {
        if (requestRef.current !== requestId) {
          return
        }
        setState({
          status: 'error',
          message: errorMessage(reason, 'Не удалось загрузить треды'),
        })
      })
  }, [agentId, reloadToken, sort.direction, sort.field])

  /** Повторяет запрос тредов с текущей сортировкой и фильтром с offset 0. */
  const reload = useCallback((): void => {
    setReloadToken((current) => current + 1)
  }, [])

  /** Догружает следующую страницу тредов и добавляет её к уже показанным. */
  const loadMore = useCallback((): void => {
    if (state.status !== 'ready' || !state.hasMore || state.isLoadingMore) {
      return
    }

    const requestId = requestRef.current + 1
    requestRef.current = requestId
    const offset = offsetRef.current
    const loadedThreads: readonly AgentDialogSummary[] = state.threads

    setState({ ...state, isLoadingMore: true, loadMoreError: undefined })

    void fetchAgentDialogs(
      agentId,
      { field: sort.field, direction: sort.direction },
      { limit: AGENT_DIALOGS_PAGE_LIMIT, offset },
    )
      .then((page) => {
        if (requestRef.current !== requestId) {
          return
        }
        offsetRef.current = offset + page.length
        setState({
          status: 'ready',
          threads: [...loadedThreads, ...page],
          hasMore: page.length >= AGENT_DIALOGS_PAGE_LIMIT,
          isLoadingMore: false,
        })
      })
      .catch((reason: unknown) => {
        if (requestRef.current !== requestId) {
          return
        }
        setState({
          status: 'ready',
          threads: loadedThreads,
          hasMore: true,
          isLoadingMore: false,
          loadMoreError: errorMessage(
            reason,
            'Не удалось загрузить следующую страницу тредов',
          ),
        })
      })
  }, [agentId, sort.direction, sort.field, state])

  return { state, reload, loadMore }
}
