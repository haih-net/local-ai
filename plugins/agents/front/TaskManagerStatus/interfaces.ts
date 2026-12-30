/** Сводка по активным диалогам одного работающего агента. */
export interface TaskManagerAgentStatus {
  /** Идентификатор агента; пустая строка — запросы без привязки к агенту. */
  readonly agentId: string
  /** Отображаемое имя агента. */
  readonly name: string
  /** Число активных запросов (диалогов) агента. */
  readonly activeDialogs: number
}

/** Суммарные показатели активных задач для верхней панели. */
export interface TaskManagerTotals {
  /** Число выполняющихся задач. */
  readonly requests: number
  /** Суммарный контекст последних шагов активных задач в токенах. */
  readonly contextTokens: number
  /** Суммарное число ходов активных задач. */
  readonly turns: number
  /** Суммарное число вызовов инструментов активных задач. */
  readonly toolCalls: number
}

/** Агрегированное состояние таск-менеджера для верхней панели. */
export interface TaskManagerActivitySummary {
  /** Работающие агенты с числом активных диалогов. */
  readonly agents: readonly TaskManagerAgentStatus[]
  /** Суммарные показатели активных задач. */
  readonly totals: TaskManagerTotals
}

/** Свойства контейнера счётчиков таск-менеджера в верхней панели. */
export interface TaskManagerStatusProps {
  /** Открывает окно «Таск-менеджер». */
  readonly onOpen: () => void
}

/** Свойства представления счётчиков таск-менеджера в верхней панели. */
export interface TaskManagerStatusViewProps {
  /** Агрегированная сводка активных задач. */
  readonly summary: TaskManagerActivitySummary
  /** Открывает окно «Таск-менеджер». */
  readonly onOpen: () => void
}
