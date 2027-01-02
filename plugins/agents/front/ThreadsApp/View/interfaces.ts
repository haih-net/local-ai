import type {
  AgentDialogSort,
  AgentDialogSortDirection,
  AgentDialogSortField,
} from '../../api/contracts'
import type {
  ThreadsAppAgentsState,
  ThreadsAppThreadsState,
} from '../interfaces'

/** Свойства представления окна «Треды». */
export interface ThreadsAppViewProps {
  /** Состояние справочника агентов для выбора. */
  readonly agentsState: ThreadsAppAgentsState
  /** Идентификатор выбранного агента-фильтра; без него показана лента всех тредов. */
  readonly selectedAgentId?: string
  /** Выбирает агента-фильтр; `undefined` сбрасывает фильтр на «Все агенты». */
  readonly onSelectAgent: (agentId: string | undefined) => void
  /** Повторяет загрузку списка агентов после ошибки. */
  readonly onRetryAgents: () => void
  /** Текущая сортировка тредов, уходящая в запрос. */
  readonly sort: AgentDialogSort
  /** Меняет поле сортировки тредов. */
  readonly onChangeField: (field: AgentDialogSortField) => void
  /** Меняет направление сортировки тредов. */
  readonly onChangeDirection: (direction: AgentDialogSortDirection) => void
  /** Состояние загрузки тредов (ленты или выбранного агента). */
  readonly threadsState: ThreadsAppThreadsState
  /** Открывает тред в окне «ИИ-Агент» с агентом и тредом строки. */
  readonly onOpenThread: (agentId: string, threadId: string) => void
  /** Повторяет запрос тредов после ошибки с offset 0. */
  readonly onRetryThreads: () => void
  /** Догружает следующую страницу тредов. */
  readonly onLoadMore: () => void
}
