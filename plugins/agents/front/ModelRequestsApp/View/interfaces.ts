import type { ModelRequestsState } from '../interfaces'

/** Свойства представления окна «Запросы к модели». */
export interface ModelRequestsAppViewProps {
  /** Идентификатор агента; без него окно подсказывает открыть запросы из диалога. */
  readonly agentId?: string
  /** Идентификатор диалога; без него показывается пустое состояние нового диалога. */
  readonly dialogId?: string
  /** Состояние загрузки списка запросов диалога. */
  readonly state: ModelRequestsState
  /** Повторяет загрузку списка запросов. */
  readonly onRetry: () => void
}
