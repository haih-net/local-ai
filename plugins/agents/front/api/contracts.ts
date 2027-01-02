/** JSON-значение, которое возвращает GraphQL-контур агентов. */
export type AgentJsonValue =
  | boolean
  | number
  | string
  | null
  | readonly AgentJsonValue[]
  | { readonly [key: string]: AgentJsonValue }

/** Тип живого события агента в общем потоке. */
export type AgentActivityType =
  | 'message.accepted'
  | 'turn.started'
  | 'turn.completed'
  | 'item.started'
  | 'item.delta'
  | 'item.completed'
  | 'interaction.requested'
  | 'session.changed'
  | 'progress'
  | 'warning'
  | 'message.completed'
  | 'message.failed'
  | 'task.event'
  | 'token.usage'

/** Источник события общего потока активности агентов. */
export type AgentActivitySource = 'message' | 'task'

/** Нормализованное живое событие агента из SSE-потока или WebSocket. */
export interface AgentActivityEvent {
  readonly sequence: number
  readonly source: AgentActivitySource
  readonly type: AgentActivityType
  readonly agentId?: string
  readonly sessionId?: string
  readonly invocationId?: string
  readonly taskId?: string
  readonly turnId?: string
  readonly itemId?: string
  readonly itemType?: string
  readonly payload: AgentJsonValue
  readonly createdAt: string
}

/** Значение настройки config.toml в редакторе. */
export type AgentConfigValue =
  | boolean
  | number
  | string
  | readonly AgentConfigValue[]
  | { readonly [key: string]: AgentConfigValue }

/** Документ config.toml в виде JSON-дерева для формы настроек. */
export type AgentConfigDocument = Readonly<Record<string, AgentConfigValue>>

/** Настроенный агент вместе с конфигурацией и путями. */
export interface AgentSummary {
  readonly id: string
  readonly name: string
  readonly configId: string
  readonly configName: string
  /** Индивидуальные настройки агента, переопределяющие выбранную конфигурацию. */
  readonly settings: AgentConfigDocument
  readonly createdAt: string
  readonly updatedAt: string
}

/** Поле сортировки списка тредов агента в запросе `agentDialogs`. */
export type AgentDialogSortField =
  'UPDATED_AT' | 'CREATED_AT' | 'TOKENS_USED' | 'TITLE'

/** Направление сортировки списка тредов агента. */
export type AgentDialogSortDirection = 'ASC' | 'DESC'

/** Явная сортировка списка тредов, которую ядро не подставляет само. */
export interface AgentDialogSort {
  readonly field: AgentDialogSortField
  readonly direction: AgentDialogSortDirection
}

/** Параметры страницы списка тредов в запросе `agentDialogs`. */
export interface AgentDialogPage {
  /** Размер страницы: сколько тредов запросить. */
  readonly limit: number
  /** Смещение от начала отсортированного списка тредов. */
  readonly offset: number
}

/** Краткое описание диалога агента из списка тредов Codex. */
export interface AgentDialogSummary {
  readonly id: string
  /** Идентификатор агента-владельца треда. */
  readonly agentId: string
  /** Название треда, если оно задано в Codex. */
  readonly title: string | null
  readonly preview: string
  readonly createdAt: string
  readonly updatedAt: string
  /** Сколько токенов израсходовано в треде. */
  readonly tokensUsed: number
}

/** Роль автора сообщения в истории диалога агента. */
export type AgentDialogMessageRole = 'user' | 'assistant'

/** Сообщение истории диалога агента. */
export interface AgentDialogMessage {
  readonly role: AgentDialogMessageRole
  readonly text: string
  readonly createdAt: string
}

/** Диалог агента вместе с историей сообщений. */
export interface AgentDialog extends AgentDialogSummary {
  readonly messages: readonly AgentDialogMessage[]
  /** Предупреждение, если часть истории не удалось прочитать. */
  readonly warning?: string | null
}

/** Полное тело одного запроса, ушедшего провайдеру модели, из trace-бандла. */
export interface AgentInferenceRequest {
  /** Идентификатор вызова инференса (`inference_call_id`). */
  readonly id: string
  readonly traceId: string
  readonly createdAt: string
  /** Сырой JSON тела запроса; форматирование выполняет интерфейс. */
  readonly body: string
  /** Идентификатор хода Codex, если он известен. */
  readonly turnId: string | null
  /** Номер попытки внутри хода, начиная с 1. */
  readonly attempt: number
}

/** Переиспользуемая конфигурация Codex вместе с содержимым config.toml. */
export interface AgentConfiguration {
  readonly id: string
  readonly name: string
  /** Для глобального профиля — `.codex`, для локального — null. */
  readonly folder: string | null
  readonly configText: string
  readonly config: AgentConfigDocument
  readonly issues: readonly string[]
  readonly filePath: string
  readonly createdAt: string
  readonly updatedAt: string
}

/** Вариант выпадающего списка настроек. */
export interface AgentConfigOption {
  readonly value: string
  readonly label: string
}

/** Описание поля формы настроек агента. */
export interface AgentConfigFieldSchema {
  readonly path: readonly string[]
  readonly label: string
  readonly description: string
  readonly type:
    | 'text'
    | 'textarea'
    | 'number'
    | 'boolean'
    | 'select'
    | 'list'
    | 'provider'
    | 'model'
  readonly options?: readonly AgentConfigOption[]
  readonly placeholder?: string
  /** Значение по умолчанию для формы: показывается, пока ключ не выбран явно. */
  readonly default?: AgentConfigValue
  /** Показывать поле в простой форме «Контекст и инструменты». */
  readonly quick?: boolean
  /** Предупреждение под полем в расширенной форме. */
  readonly warning?: string
}

/** Группа полей формы настроек. */
export interface AgentConfigGroupSchema {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly fields: readonly AgentConfigFieldSchema[]
}

/** Ключ записи коллекции: поле элемента массива или имя таблицы словаря. */
export type AgentConfigCollectionKey =
  | {
      readonly kind: 'field'
      readonly field: string
      readonly label: string
      readonly placeholder: string
    }
  | {
      readonly kind: 'entry'
      readonly label: string
      readonly placeholder: string
    }

/** Предустановка записи коллекции, например провайдера Polza.ai. */
export interface AgentConfigCollectionPreset {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly values: Readonly<Record<string, string | number | boolean>>
}

/** Описание коллекции записей настроек: массива или словаря таблиц. */
export interface AgentConfigCollectionSchema {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly kind: 'array' | 'map'
  readonly path: readonly string[]
  readonly key: AgentConfigCollectionKey
  readonly fields: readonly AgentConfigFieldSchema[]
  readonly presets?: readonly AgentConfigCollectionPreset[]
}

/** Схема настроек агента для построения формы. */
export interface AgentConfigSchema {
  readonly groups: readonly AgentConfigGroupSchema[]
  readonly collections: readonly AgentConfigCollectionSchema[]
}

/** Предзаполнение настроек нового агента или существующего config.toml. */
export interface AgentConfigDraft {
  readonly exists: boolean
  readonly configText: string
  readonly config: AgentConfigDocument
  readonly issues: readonly string[]
}

/** Команда создания агента на основе выбранной конфигурации. */
export interface CreateAgentInput {
  readonly name: string
  readonly configId: string
  readonly settings?: AgentConfigDocument
}

/** Команда изменения агента. */
export interface UpdateAgentInput {
  readonly name?: string
  readonly configId?: string
  readonly settings?: AgentConfigDocument
}

/** Команда создания переиспользуемой конфигурации Codex. */
export interface CreateAgentConfigInput {
  readonly name: string
  readonly folder?: string | null
  readonly config?: AgentConfigDocument
  readonly configText?: string
}

/** Команда изменения переиспользуемой конфигурации Codex. */
export interface UpdateAgentConfigInput {
  readonly name?: string
  readonly config?: AgentConfigDocument
  readonly configText?: string
}

/** Модель, доступная у выбранного провайдера. */
export interface AgentProviderModel {
  readonly id: string
  readonly name: string
  readonly contextLength?: number
}

/** Результат загрузки каталога моделей провайдера. */
export interface AgentProviderModelCatalog {
  readonly models: readonly AgentProviderModel[]
  readonly error?: string
}

/** Тело запроса к потоковому HTTP-эндпоинту агента. */
export interface AgentStreamRequest {
  readonly agentId: string
  readonly message: string
  readonly clientRequestId?: string
  readonly sessionId?: string
  /** Включает запись trace-бандлов запроса к модели на этом ходе. */
  readonly debugRequests?: boolean
}

/** Статус сохраняемой задачи агента в контракте runtime. */
export type AgentTaskStatusValue =
  | 'queued'
  | 'running'
  | 'waiting_approval'
  | 'waiting_input'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'interrupted'

/** Нормализованная ошибка задачи, хода или запроса агента. */
export interface AgentTaskError {
  readonly code?: string
  readonly message: string
  readonly diagnostic?: string
}

/** Ход сохраняемой задачи агента. */
export interface AgentTaskTurn {
  readonly id: string
  readonly input: string
  readonly status: AgentTaskStatusValue
  readonly createdAt: string
  readonly startedAt?: string
  readonly completedAt?: string
  readonly result?: string
  readonly error?: AgentTaskError
}

/** Сообщение пользователя или агента внутри сохраняемой задачи. */
export interface AgentTaskMessage {
  readonly id: string
  readonly role: 'user' | 'assistant' | 'system'
  readonly text: string
  readonly createdAt: string
}

/** Снимок сохраняемой задачи из GraphQL-контракта runtime. */
export interface AgentTaskView {
  readonly id: string
  readonly agentId: string
  readonly adapterId: string
  readonly title: string
  readonly status: AgentTaskStatusValue
  readonly sessionId?: string
  readonly turns: readonly AgentTaskTurn[]
  readonly messages: readonly AgentTaskMessage[]
  readonly activeTurnId?: string
  readonly result?: string
  readonly error?: AgentTaskError
  readonly createdAt: string
  readonly updatedAt: string
}

/** Событие журнала сохраняемой задачи для восстановления проекции. */
export interface AgentTaskEventView {
  readonly id: string
  readonly sequence: number
  readonly taskId: string
  readonly turnId?: string
  readonly type: string
  readonly payload: AgentJsonValue
  readonly createdAt: string
}

/** Команда создания сохраняемой задачи. */
export interface CreateAgentTaskInput {
  readonly clientRequestId: string
  readonly agentId: string
  readonly prompt: string
  readonly title?: string
}

/** Команда продолжения задачи новым сообщением. */
export interface ContinueAgentTaskInput {
  readonly clientRequestId: string
  readonly taskId: string
  readonly prompt: string
}

/** Команда отмены задачи. */
export interface CancelAgentTaskInput {
  readonly clientRequestId: string
  readonly taskId: string
}

/** Ответ пользователя на запрос подтверждения или ввода инструмента. */
export interface AgentRequestResponsePayload {
  readonly approved?: boolean
  readonly input?: AgentJsonValue
  readonly reason?: string
}

/** Команда ответа на ожидающий запрос агента. */
export interface RespondAgentRequestInput {
  readonly clientRequestId: string
  readonly taskId: string
  readonly requestId: string
  readonly response: AgentRequestResponsePayload
}
