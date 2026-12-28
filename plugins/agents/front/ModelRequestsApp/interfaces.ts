import type { AgentInferenceRequest } from '../api/contracts'

/** Состояние загрузки запросов диалога к модели. */
export type ModelRequestsState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | {
      readonly status: 'ready'
      readonly requests: readonly AgentInferenceRequest[]
    }

/** Состояние и повтор загрузки запросов диалога к модели. */
export interface ModelRequestsController {
  readonly state: ModelRequestsState
  /** Повторяет загрузку списка запросов. */
  readonly retry: () => void
}

/** Свойства строки запроса в списке окна «Запросы к модели». */
export interface ModelRequestsAppItemProps {
  /** Запрос к модели, который открывается по нажатию на строку. */
  readonly request: AgentInferenceRequest
  /** Порядковый номер запроса в списке, начиная с 1. */
  readonly position: number
  /** Выбран ли этот запрос для показа тела. */
  readonly isSelected: boolean
  /** Выбирает запрос по его идентификатору. */
  readonly onSelect: (id: string) => void
}
