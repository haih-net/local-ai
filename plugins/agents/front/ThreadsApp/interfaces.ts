import type { AgentDialogSummary, AgentSummary } from '../api/contracts'

/** Состояние загрузки списка агентов для выбора в окне «Треды». */
export type ThreadsAppAgentsState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | { readonly status: 'ready'; readonly agents: readonly AgentSummary[] }

/** Загрузка списка агентов окна «Треды» и повтор запроса. */
export interface ThreadsAppAgentsController {
  readonly state: ThreadsAppAgentsState
  /** Повторяет загрузку списка агентов. */
  readonly reload: () => void
}

/** Состояние загрузки страницы тредов (общей ленты или тредов выбранного агента). */
export type ThreadsAppThreadsState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | {
      readonly status: 'ready'
      /** Уже загруженные треды в порядке сервера. */
      readonly threads: readonly AgentDialogSummary[]
      /** На сервере есть следующая страница тредов. */
      readonly hasMore: boolean
      /** Идёт догрузка следующей страницы. */
      readonly isLoadingMore: boolean
      /** Ошибка догрузки следующей страницы, если она не удалась. */
      readonly loadMoreError?: string
    }

/** Загрузка тредов с пагинацией, повтор запроса и догрузка следующей страницы. */
export interface ThreadsAppThreadsController {
  readonly state: ThreadsAppThreadsState
  /** Повторяет запрос тредов с текущей сортировкой и фильтром с offset 0. */
  readonly reload: () => void
  /** Догружает следующую страницу тредов и добавляет её к списку. */
  readonly loadMore: () => void
}
