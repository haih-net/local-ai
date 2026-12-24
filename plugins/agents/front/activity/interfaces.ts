import type { AgentJsonValue } from '../api/contracts'
import type { AgentContextView, AgentTokenUsageView } from '../usage'

/** Статус запроса, хода или элемента в таск-менеджере. */
export type ActivityStatus =
  | 'queued'
  | 'running'
  | 'waiting'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'interrupted'
  | 'unknown'

/** Вид элемента выполнения внутри хода. */
export type ActivityItemKind = 'message' | 'tool' | 'interaction'

/** Вид запроса взаимодействия: подтверждение действия или ввод данных. */
export type ActivityInteractionKind = 'approval' | 'input'

/** Элемент выполнения: сообщение агента, инструмент или запрос взаимодействия. */
export interface ActivityItem {
  readonly id: string
  readonly kind: ActivityItemKind
  readonly title: string
  readonly text: string
  readonly itemType?: string
  /** Вид запроса для элементов взаимодействия. */
  readonly interactionKind?: ActivityInteractionKind
  readonly input?: AgentJsonValue
  readonly output?: AgentJsonValue
  readonly status: ActivityStatus
  readonly isError?: boolean
}

/** Служебная запись ограниченного журнала запроса. */
export interface ActivityLogEntry {
  readonly sequence: number
  readonly type: string
  readonly message: string
  readonly payload: AgentJsonValue
  readonly createdAt: string
}

/** Ход внутри запроса агента. */
export interface ActivityTurn {
  readonly id: string
  readonly status: ActivityStatus
  readonly startedAt: string
  readonly updatedAt: string
  readonly items: readonly ActivityItem[]
  readonly log: readonly ActivityLogEntry[]
  /** Накопленный расход токенов хода из событий token.usage. */
  readonly usage?: AgentTokenUsageView
  /** Контекст последнего шага хода из событий token.usage. */
  readonly context?: AgentContextView
}

/** Ошибка выполнения запроса в терминальном состоянии. */
export interface ActivityError {
  readonly code?: string
  readonly message: string
  readonly diagnostic?: string
}

/** Запрос агента: прямое сообщение или сохраняемая задача. */
export interface ActivityRequest {
  readonly key: string
  readonly source: 'message' | 'task'
  readonly id: string
  readonly providerId?: string
  readonly conversationId?: string
  readonly taskId?: string
  readonly title: string
  readonly prompt: string
  readonly status: ActivityStatus
  readonly startedAt: string
  readonly updatedAt: string
  readonly finishedAt?: string
  readonly sessionId?: string
  /** Идентификатор выполняемого хода из снимка runtime. */
  readonly activeTurnId?: string
  readonly result?: string
  readonly error?: ActivityError
  readonly turns: readonly ActivityTurn[]
  readonly log: readonly ActivityLogEntry[]
  readonly lastSequence: number
  /** Расход токенов по запросу: покомпонентная сумма ходов. */
  readonly usage?: AgentTokenUsageView
  /** Контекст последнего шага по событиям token.usage запроса. */
  readonly context?: AgentContextView
}

/** Снимок живого потока для таск-менеджера. */
export interface ActivitySnapshot {
  readonly requests: readonly ActivityRequest[]
}
