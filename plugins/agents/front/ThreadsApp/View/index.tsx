import type React from 'react'
import { useCallback, useMemo } from 'react'

import { Autocomplete, Button } from '@local-ai/ui-kit'

import { AgentDialogRow } from '../../AgentDialogRow'
import type { AgentDialogSummary, AgentSummary } from '../../api/contracts'
import type { ThreadsAppViewProps } from './interfaces'
import { ThreadsAppSortControl } from './SortControl'
import {
  ThreadsAppViewAgentFieldStyled,
  ThreadsAppViewBodyStyled,
  ThreadsAppViewDescriptionStyled,
  ThreadsAppViewErrorStyled,
  ThreadsAppViewErrorTextStyled,
  ThreadsAppViewHeaderStyled,
  ThreadsAppViewListStyled,
  ThreadsAppViewMoreStyled,
  ThreadsAppViewStateStyled,
  ThreadsAppViewStyled,
  ThreadsAppViewTitleStyled,
  ThreadsAppViewToolbarStyled,
} from './index.styles'

/** Пустой справочник агентов, пока он не загружен. */
const EMPTY_AGENTS: readonly AgentSummary[] = []

/** Значение варианта «Все агенты»: сбрасывает необязательный фильтр по агенту. */
const ALL_AGENTS_VALUE = ''

/** Показывает необязательный фильтр агента, сортировку и ленту тредов во всех состояниях. */
export const ThreadsAppView: React.FC<ThreadsAppViewProps> = ({
  agentsState,
  selectedAgentId,
  onSelectAgent,
  onRetryAgents,
  sort,
  onChangeField,
  onChangeDirection,
  threadsState,
  onOpenThread,
  onRetryThreads,
  onLoadMore,
}) => {
  const agents =
    agentsState.status === 'ready' ? agentsState.agents : EMPTY_AGENTS

  const agentOptions = useMemo(
    () => [
      { value: ALL_AGENTS_VALUE, label: 'Все агенты' },
      ...agents.map((agent) => ({
        value: agent.id,
        label: agent.name,
        description: agent.configName,
      })),
    ],
    [agents],
  )

  const agentNames = useMemo(
    () => new Map(agents.map((agent) => [agent.id, agent.name])),
    [agents],
  )

  /** Переводит выбор поля в фильтр: «Все агенты» сбрасывает фильтр. */
  const handleAgentChange = useCallback(
    (value: string | undefined): void => {
      onSelectAgent(value === undefined || value === '' ? undefined : value)
    },
    [onSelectAgent],
  )

  /** Открывает тред в окне «ИИ-Агент» с агентом и тредом из строки. */
  const handleOpenThread = useCallback(
    (dialog: AgentDialogSummary): void => {
      onOpenThread(dialog.agentId, dialog.id)
    },
    [onOpenThread],
  )

  const isFiltered = selectedAgentId !== undefined

  return (
    <ThreadsAppViewStyled>
      <ThreadsAppViewHeaderStyled>
        <ThreadsAppViewTitleStyled>Треды</ThreadsAppViewTitleStyled>
        <ThreadsAppViewDescriptionStyled>
          Лента тредов сообщений: имя агента, название или первое сообщение,
          даты и токены. Агент — необязательный фильтр, сортировка всегда уходит
          в запрос явно.
        </ThreadsAppViewDescriptionStyled>
      </ThreadsAppViewHeaderStyled>
      <ThreadsAppViewBodyStyled>
        {agentsState.status === 'loading' ? (
          <ThreadsAppViewStateStyled role="status">
            Загрузка агентов…
          </ThreadsAppViewStateStyled>
        ) : null}
        {agentsState.status === 'error' ? (
          <ThreadsAppViewErrorStyled role="alert">
            <ThreadsAppViewErrorTextStyled>
              {agentsState.message}
            </ThreadsAppViewErrorTextStyled>
            <Button onPress={onRetryAgents} size="small">
              Повторить
            </Button>
          </ThreadsAppViewErrorStyled>
        ) : null}
        {agentsState.status === 'ready' && agents.length === 0 ? (
          <ThreadsAppViewStateStyled>
            Ни один агент ещё не настроен.
          </ThreadsAppViewStateStyled>
        ) : null}
        {agentsState.status === 'ready' && agents.length > 0 ? (
          <>
            <ThreadsAppViewToolbarStyled>
              <ThreadsAppViewAgentFieldStyled>
                <Autocomplete
                  emptyText="Агенты не найдены"
                  label="Агент"
                  onChange={handleAgentChange}
                  options={agentOptions}
                  placeholder="Все агенты"
                  value={selectedAgentId ?? ALL_AGENTS_VALUE}
                />
              </ThreadsAppViewAgentFieldStyled>
              <ThreadsAppSortControl
                direction={sort.direction}
                field={sort.field}
                onChangeDirection={onChangeDirection}
                onChangeField={onChangeField}
              />
            </ThreadsAppViewToolbarStyled>
            {threadsState.status === 'loading' ? (
              <ThreadsAppViewStateStyled role="status">
                Загрузка тредов…
              </ThreadsAppViewStateStyled>
            ) : null}
            {threadsState.status === 'error' ? (
              <ThreadsAppViewErrorStyled role="alert">
                <ThreadsAppViewErrorTextStyled>
                  {threadsState.message}
                </ThreadsAppViewErrorTextStyled>
                <Button onPress={onRetryThreads} size="small">
                  Повторить
                </Button>
              </ThreadsAppViewErrorStyled>
            ) : null}
            {threadsState.status === 'ready' &&
            threadsState.threads.length === 0 ? (
              <ThreadsAppViewStateStyled>
                {isFiltered ? 'У агента пока нет тредов.' : 'Тредов пока нет.'}
              </ThreadsAppViewStateStyled>
            ) : null}
            {threadsState.status === 'ready' &&
            threadsState.threads.length > 0 ? (
              <ThreadsAppViewListStyled
                aria-label={isFiltered ? 'Треды агента' : 'Треды'}
              >
                {threadsState.threads.map((thread) => (
                  <li key={thread.id}>
                    <AgentDialogRow
                      agentName={
                        agentNames.get(thread.agentId) ?? thread.agentId
                      }
                      dialog={thread}
                      onOpen={handleOpenThread}
                      showCreatedAt
                      showTokens
                    />
                  </li>
                ))}
              </ThreadsAppViewListStyled>
            ) : null}
            {threadsState.status === 'ready' &&
            threadsState.loadMoreError !== undefined ? (
              <ThreadsAppViewErrorStyled role="alert">
                <ThreadsAppViewErrorTextStyled>
                  {threadsState.loadMoreError}
                </ThreadsAppViewErrorTextStyled>
                <Button onPress={onLoadMore} size="small">
                  Повторить
                </Button>
              </ThreadsAppViewErrorStyled>
            ) : null}
            {threadsState.status === 'ready' &&
            threadsState.threads.length > 0 &&
            threadsState.hasMore &&
            threadsState.loadMoreError === undefined ? (
              <ThreadsAppViewMoreStyled>
                <Button
                  isDisabled={threadsState.isLoadingMore}
                  onPress={onLoadMore}
                  size="small"
                >
                  {threadsState.isLoadingMore ? 'Загрузка…' : 'Показать ещё'}
                </Button>
              </ThreadsAppViewMoreStyled>
            ) : null}
          </>
        ) : null}
      </ThreadsAppViewBodyStyled>
    </ThreadsAppViewStyled>
  )
}
