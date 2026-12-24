/** Расход токенов за шаг модели или накопленно за ход. */
export interface AgentTokenUsageView {
  readonly inputTokens: number
  readonly cachedInputTokens: number
  readonly cacheWriteInputTokens?: number
  readonly outputTokens: number
  readonly reasoningOutputTokens?: number
  readonly totalTokens: number
}

/** Использование контекста на последнем шаге модели. */
export interface AgentContextView {
  readonly tokens: number
  /** Рабочее окно модели; null — размер окна неизвестен. */
  readonly window: number | null
  /** true — tokens являются локальной оценкой, а не измерением провайдера. */
  readonly estimated: boolean
}

/** Нормализованное содержимое события `token.usage`. */
export interface TokenUsagePayload {
  /** Накопленный расход хода. */
  readonly turn: AgentTokenUsageView
  /** Расход последнего реального шага; отсутствует у синтетики оценки контекста. */
  readonly step?: AgentTokenUsageView
  /** Контекст на последнем шаге. */
  readonly context: AgentContextView
}

/** Строка подробностей расхода токенов для тултипа. */
export interface TokenUsageDetailRow {
  readonly id: string
  readonly label: string
  readonly value: string
}

/** Подробности расхода токенов: строки тултипа и пояснение. */
export interface TokenUsageDetails {
  readonly rows: readonly TokenUsageDetailRow[]
  readonly note?: string
}
