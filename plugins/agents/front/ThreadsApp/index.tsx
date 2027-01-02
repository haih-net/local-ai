import type React from 'react'
import { useCallback, useState } from 'react'

import type { SystemAppComponentProps } from '@local-ai/plugin-contracts/front'
import { openSystemApp } from '@local-ai/plugin-contracts/front'

import type {
  AgentDialogSort,
  AgentDialogSortDirection,
  AgentDialogSortField,
} from '../api/contracts'
import { useThreads } from './hooks/useThreads'
import { useThreadsAgents } from './hooks/useThreadsAgents'
import { ThreadsAppView } from './View'

/** Сортировка тредов по умолчанию: дата обновления по убыванию. */
const DEFAULT_THREADS_SORT: AgentDialogSort = {
  field: 'UPDATED_AT',
  direction: 'DESC',
}

/** Окно «Треды»: лента тредов, необязательный фильтр по агенту, сортировка и пагинация. */
export const ThreadsApp: React.FC<SystemAppComponentProps> = ({ params }) => {
  const { state: agentsState, reload: reloadAgents } = useThreadsAgents()
  const [selectedAgentId, setSelectedAgentId] = useState<string | undefined>(
    params?.agentId,
  )

  const [sort, setSort] = useState<AgentDialogSort>(DEFAULT_THREADS_SORT)

  const {
    state: threadsState,
    reload: reloadThreads,
    loadMore: loadMoreThreads,
  } = useThreads(selectedAgentId, sort)

  /** Меняет необязательный фильтр по агенту; сброс поля возвращает ленту всех тредов. */
  const handleSelectAgent = useCallback((agentId: string | undefined): void => {
    setSelectedAgentId(agentId)
  }, [])

  /** Меняет поле сортировки, по которому уйдёт следующий запрос тредов. */
  const handleChangeField = useCallback((field: AgentDialogSortField): void => {
    setSort((current) => ({ ...current, field }))
  }, [])

  /** Меняет направление сортировки, по которому уйдёт следующий запрос тредов. */
  const handleChangeDirection = useCallback(
    (direction: AgentDialogSortDirection): void => {
      setSort((current) => ({ ...current, direction }))
    },
    [],
  )

  /** Открывает выбранный тред в окне «ИИ-Агент» с агентом и тредом из строки. */
  const handleOpenThread = useCallback(
    (agentId: string, threadId: string): void => {
      openSystemApp('main-agent', {
        agentId,
        sessionId: threadId,
      })
    },
    [],
  )

  return (
    <ThreadsAppView
      agentsState={agentsState}
      onChangeDirection={handleChangeDirection}
      onChangeField={handleChangeField}
      onLoadMore={loadMoreThreads}
      onOpenThread={handleOpenThread}
      onRetryAgents={reloadAgents}
      onRetryThreads={reloadThreads}
      onSelectAgent={handleSelectAgent}
      selectedAgentId={selectedAgentId}
      sort={sort}
      threadsState={threadsState}
    />
  )
}
