/** Значение, которое можно сохранить в конфигурации и показать через API. */
export type AgentJsonValue =
  | boolean
  | number
  | string
  | null
  | readonly AgentJsonValue[]
  | { readonly [key: string]: AgentJsonValue }

/** Состояние задачи, общее для всех адаптеров агентов. */
export type AgentTaskStatus =
  | 'queued'
  | 'running'
  | 'waiting_approval'
  | 'waiting_input'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'interrupted'

/** Состояние отдельного хода внутри задачи. */
export type AgentTurnStatus =
  | 'queued'
  | 'running'
  | 'waiting_approval'
  | 'waiting_input'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'interrupted'

/** Инициатор команды или породивший её агент. */
export interface AgentActor {
  readonly kind: 'system' | 'user' | 'agent'
  readonly id: string
}

/** Нормализованная ошибка, пригодная для клиента и диагностического журнала. */
export interface AgentError {
  readonly code:
    | 'adapter_error'
    | 'cancelled'
    | 'idempotency_conflict'
    | 'input_too_large'
    | 'interrupted'
    | 'invalid_state'
    | 'limit_exceeded'
    | 'not_found'
    | 'process_failure'
    | 'protocol_error'
    | 'provider_unavailable'
    | 'timeout'
    | 'unsupported_action'
    | 'validation'
  readonly message: string
  readonly diagnostic?: string
}

/** Сообщение пользователя или агента, сохранённое в задаче. */
export interface AgentMessage {
  readonly id: string
  readonly role: 'user' | 'assistant' | 'system'
  readonly text: string
  readonly createdAt: string
}

/** Один шаг выполнения задачи; продолжение создаёт следующий ход. */
export interface AgentTurn {
  readonly id: string
  readonly input: string
  readonly status: AgentTurnStatus
  readonly attempt: number
  readonly createdAt: string
  readonly startedAt?: string
  readonly completedAt?: string
  readonly result?: string
  readonly error?: AgentError
}

/** Задача агента как единый снимок состояния для всех внешних клиентов. */
export interface AgentTask {
  readonly id: string
  readonly providerId: string
  readonly adapterId: string
  readonly title: string
  readonly initiator: AgentActor
  readonly visibility: 'local' | 'agent'
  readonly status: AgentTaskStatus
  readonly config: Readonly<Record<string, AgentJsonValue>>
  readonly sessionId?: string
  readonly turns: readonly AgentTurn[]
  readonly messages: readonly AgentMessage[]
  readonly activeTurnId?: string
  readonly result?: string
  readonly error?: AgentError
  readonly createdAt: string
  readonly updatedAt: string
}

/** Тип события журнала; полезная нагрузка остаётся JSON для расширяемости адаптеров. */
export type AgentTaskEventType =
  | 'task.created'
  | 'task.status_changed'
  | 'turn.status_changed'
  | 'message.added'
  | 'assistant.delta'
  | 'tool.call'
  | 'tool.result'
  | 'approval.requested'
  | 'input.requested'
  | 'session.changed'
  | 'progress'
  | 'system.warning'

/** Событие с глобальным монотонным номером для восстановления подписки. */
export interface AgentTaskEvent {
  readonly id: string
  readonly sequence: number
  readonly taskId: string
  readonly turnId?: string
  readonly type: AgentTaskEventType
  readonly payload: AgentJsonValue
  readonly createdAt: string
}

/** Возможности, которые адаптер действительно реализует и не имитирует runtime. */
export interface AgentCapabilities {
  readonly continuation: boolean
  readonly cancellation: boolean
  readonly toolCalls: boolean
  readonly approvals: boolean
  readonly userInput: boolean
}

/** Поле, которое провайдер объявляет для своей конфигурации. */
export interface AgentProviderConfigField {
  readonly name: string
  readonly label: string
  readonly type: 'text' | 'password' | 'select' | 'boolean'
  readonly required: boolean
  readonly secret: boolean
  readonly options?: readonly string[]
}

/** Описание провайдера, доступного клиенту через общий контракт задач. */
export interface AgentProvider {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly adapterId: string
  readonly capabilities: AgentCapabilities
  readonly configFields: readonly AgentProviderConfigField[]
  readonly available: boolean
  readonly unavailableReason?: string
}

/** Конфигурация провайдера до обогащения состоянием доступности. */
export type AgentProviderDefinition = Omit<
  AgentProvider,
  'available' | 'unavailableReason'
>

/** Вход адаптера на один ход агента независимо от режима вызова. */
export interface AgentTurnInput {
  readonly turnId: string
  readonly providerId: string
  readonly prompt: string
  readonly sessionId?: string
  readonly config: Readonly<Record<string, AgentJsonValue>>
  /** Включает запись trace-бандлов Codex с полным телом запроса к модели. */
  readonly debugRequests?: boolean
}

/** Расход токенов за шаг модели или накопленно за ход. */
export interface AgentTokenUsage {
  readonly inputTokens: number
  readonly cachedInputTokens: number
  readonly cacheWriteInputTokens?: number
  readonly outputTokens: number
  readonly reasoningOutputTokens?: number
  readonly totalTokens: number
}

/** Использование контекста на последнем шаге модели. */
export interface AgentContextUsage {
  readonly tokens: number
  readonly window: number | null
  readonly estimated: boolean
}

/** Потокобезопасные события, которые адаптер отдаёт только через runtime. */
export type AgentAdapterEvent =
  | {
      readonly type: 'turn_started'
      readonly turnId: string
      readonly status?: string
    }
  | {
      readonly type: 'turn_completed'
      readonly turnId: string
      readonly status: 'completed' | 'failed' | 'cancelled' | 'interrupted'
    }
  | {
      readonly type: 'assistant_delta'
      readonly text: string
      readonly turnId?: string
      readonly itemId?: string
      readonly itemType?: string
    }
  | {
      readonly type: 'assistant_message'
      readonly text: string
      readonly turnId?: string
      readonly itemId?: string
      readonly itemType?: string
    }
  | {
      readonly type: 'tool_call'
      readonly toolCallId: string
      readonly name: string
      readonly input: AgentJsonValue
      readonly turnId?: string
      readonly itemType?: string
    }
  | {
      readonly type: 'tool_result'
      readonly toolCallId: string
      readonly output: AgentJsonValue
      readonly isError: boolean
      readonly turnId?: string
      readonly itemType?: string
    }
  | {
      readonly type: 'approval_requested'
      readonly requestId: string
      readonly title: string
      readonly details: AgentJsonValue
      readonly turnId?: string
    }
  | {
      readonly type: 'input_requested'
      readonly requestId: string
      readonly prompt: string
      readonly turnId?: string
    }
  | {
      readonly type: 'token_usage'
      readonly turnId?: string
      readonly turn: AgentTokenUsage
      readonly step?: AgentTokenUsage
      readonly context: AgentContextUsage
    }
  | { readonly type: 'session_changed'; readonly sessionId: string }
  | { readonly type: 'progress'; readonly message: string }
  | { readonly type: 'warning'; readonly message: string }

/** Ответ пользователя на запрос подтверждения или ввода инструмента. */
export interface AgentRequestResponse {
  readonly approved?: boolean
  readonly input?: AgentJsonValue
  readonly reason?: string
}

/** Итог выполнения хода, который адаптер возвращает runtime. */
export type AgentTurnResult =
  | { readonly status: 'succeeded'; readonly result?: string }
  | { readonly status: 'failed'; readonly error: AgentError }
  | { readonly status: 'cancelled' }
  | { readonly status: 'interrupted' }

/** Управление одним запущенным ходом со стороны runtime. */
export interface AgentTurnHandle {
  readonly completion: Promise<AgentTurnResult>
  readonly cancel: () => Promise<void>
  readonly respond: (
    requestId: string,
    response: AgentRequestResponse,
  ) => Promise<void>
}

/** Контекст адаптера, через который он публикует события, но не меняет состояние задач. */
export interface AgentExecutionContext {
  readonly emit: (event: AgentAdapterEvent) => void
}

/** Общий контракт адаптера агента независимо от транспорта и провайдера. */
export interface AgentAdapter {
  readonly id: string
  readonly capabilities: AgentCapabilities
  readonly execute: (
    input: AgentTurnInput,
    context: AgentExecutionContext,
  ) => Promise<AgentTurnHandle>
}

/** Команда идемпотентного создания задачи. */
export interface CreateAgentTaskCommand {
  readonly clientRequestId: string
  readonly providerId: string
  readonly prompt: string
  readonly title?: string
  readonly config?: Readonly<Record<string, AgentJsonValue>>
  readonly actor: AgentActor
}

/** Команда продолжения существующей задачи новым сообщением. */
export interface ContinueAgentTaskCommand {
  readonly clientRequestId: string
  readonly taskId: string
  readonly prompt: string
  readonly actor: AgentActor
}

/** Команда отмены очереди и активного хода задачи. */
export interface CancelAgentTaskCommand {
  readonly clientRequestId: string
  readonly taskId: string
  readonly actor: AgentActor
}

/** Команда ответа на подтверждение или вопрос адаптера. */
export interface RespondAgentRequestCommand {
  readonly clientRequestId: string
  readonly taskId: string
  readonly requestId: string
  readonly response: AgentRequestResponse
  readonly actor: AgentActor
}

/** Настройки подписки на журнал задач. */
export interface AgentEventSubscriptionOptions {
  readonly taskId?: string
  readonly afterSequence?: number
}
