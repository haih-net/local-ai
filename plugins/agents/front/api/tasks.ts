import { requestGraphql } from '@local-ai/plugin-contracts/front'

import type {
  AgentJsonValue,
  AgentTaskError,
  AgentTaskEventView,
  AgentTaskMessage,
  AgentTaskStatusValue,
  AgentTaskTurn,
  AgentTaskView,
  CancelAgentTaskInput,
  ContinueAgentTaskInput,
  CreateAgentTaskInput,
  RespondAgentRequestInput,
} from './contracts'

/** Поля ошибки задачи в GraphQL-контракте runtime. */
const TASK_ERROR_FIELDS = `
  code
  message
  diagnostic
`

/** Поля хода сохраняемой задачи в GraphQL-контракте runtime. */
const TASK_TURN_FIELDS = `
  id
  input
  status
  createdAt
  startedAt
  completedAt
  result
  error { ${TASK_ERROR_FIELDS} }
`

/** Поля снимка сохраняемой задачи в GraphQL-контракте runtime. */
const TASK_FIELDS = `
  id
  providerId
  adapterId
  title
  status
  sessionId
  activeTurnId
  result
  error { ${TASK_ERROR_FIELDS} }
  createdAt
  updatedAt
  messages { id role text createdAt }
  turns { ${TASK_TURN_FIELDS} }
`

const AGENT_TASKS_QUERY = `query AgentTasks($limit: Int) {
  agentTasks(limit: $limit) { ${TASK_FIELDS} }
}`

const AGENT_TASK_EVENTS_QUERY = `query AgentTaskEvents($afterSequence: Int, $limit: Int) {
  agentTaskEvents(afterSequence: $afterSequence, limit: $limit) {
    id
    sequence
    taskId
    turnId
    type
    payload
    createdAt
  }
}`

const CREATE_AGENT_TASK_MUTATION = `mutation CreateAgentTask(
  $clientRequestId: String!
  $providerId: String!
  $prompt: String!
  $title: String
) {
  createAgentTask(
    clientRequestId: $clientRequestId
    providerId: $providerId
    prompt: $prompt
    title: $title
  ) { ${TASK_FIELDS} }
}`

const CONTINUE_AGENT_TASK_MUTATION = `mutation ContinueAgentTask(
  $clientRequestId: String!
  $taskId: String!
  $prompt: String!
) {
  continueAgentTask(
    clientRequestId: $clientRequestId
    taskId: $taskId
    prompt: $prompt
  ) { ${TASK_FIELDS} }
}`

const CANCEL_AGENT_TASK_MUTATION = `mutation CancelAgentTask(
  $clientRequestId: String!
  $taskId: String!
) {
  cancelAgentTask(
    clientRequestId: $clientRequestId
    taskId: $taskId
  ) { ${TASK_FIELDS} }
}`

const RESPOND_AGENT_REQUEST_MUTATION = `mutation RespondAgentRequest(
  $clientRequestId: String!
  $taskId: String!
  $requestId: String!
  $response: JSON!
) {
  respondAgentRequest(
    clientRequestId: $clientRequestId
    taskId: $taskId
    requestId: $requestId
    response: $response
  ) { ${TASK_FIELDS} }
}`

/** Максимальное число задач, которое запрашивает таск-менеджер при старте. */
const TASK_LIST_LIMIT = 100

/** Максимальное число сохранённых событий задач для восстановления проекции. */
const TASK_EVENT_LIMIT = 5_000

interface GraphqlAgentTaskError {
  readonly code: string | null
  readonly message: string
  readonly diagnostic: string | null
}

interface GraphqlAgentTaskTurn {
  readonly id: string
  readonly input: string
  readonly status: string
  readonly createdAt: string
  readonly startedAt: string | null
  readonly completedAt: string | null
  readonly result: string | null
  readonly error: GraphqlAgentTaskError | null
}

interface GraphqlAgentTaskMessage {
  readonly id: string
  readonly role: string
  readonly text: string
  readonly createdAt: string
}

interface GraphqlAgentTask {
  readonly id: string
  readonly providerId: string
  readonly adapterId: string
  readonly title: string
  readonly status: string
  readonly sessionId: string | null
  readonly activeTurnId: string | null
  readonly result: string | null
  readonly error: GraphqlAgentTaskError | null
  readonly createdAt: string
  readonly updatedAt: string
  readonly messages: readonly GraphqlAgentTaskMessage[]
  readonly turns: readonly GraphqlAgentTaskTurn[]
}

interface GraphqlAgentTaskEvent {
  readonly id: string
  readonly sequence: number
  readonly taskId: string
  readonly turnId: string | null
  readonly type: string
  readonly payload: AgentJsonValue
  readonly createdAt: string
}

const TASK_STATUS_BY_GRAPHQL: Readonly<Record<string, AgentTaskStatusValue>> = {
  QUEUED: 'queued',
  RUNNING: 'running',
  WAITING_APPROVAL: 'waiting_approval',
  WAITING_INPUT: 'waiting_input',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
  INTERRUPTED: 'interrupted',
}

/** Переводит статус задачи из GraphQL-перечисления в доменное значение. */
const normalizeTaskStatus = (value: string): AgentTaskStatusValue =>
  TASK_STATUS_BY_GRAPHQL[value.toUpperCase()] ?? 'queued'

/** Приводит nullable-ошибку GraphQL к доменному виду. */
const normalizeTaskError = (
  value: GraphqlAgentTaskError | null | undefined,
): AgentTaskError | undefined => {
  if (value === null || value === undefined) {
    return undefined
  }

  return {
    ...(value.code === null ? {} : { code: value.code }),
    message: value.message,
    ...(value.diagnostic === null || value.diagnostic === undefined
      ? {}
      : { diagnostic: value.diagnostic }),
  }
}

/** Приводит nullable-строку GraphQL к необязательному значению. */
const normalizeOptionalString = (
  value: string | null | undefined,
): string | undefined =>
  value === null || value === undefined ? undefined : value

/** Приводит роль сообщения к известному набору контракта. */
const normalizeMessageRole = (value: string): AgentTaskMessage['role'] => {
  switch (value) {
    case 'user':
    case 'system':
      return value
    default:
      return 'assistant'
  }
}

/** Приводит ход задачи из GraphQL к доменному виду. */
const normalizeTaskTurn = (turn: GraphqlAgentTaskTurn): AgentTaskTurn => {
  const startedAt = normalizeOptionalString(turn.startedAt)
  const completedAt = normalizeOptionalString(turn.completedAt)
  const result = normalizeOptionalString(turn.result)
  const error = normalizeTaskError(turn.error)

  return {
    id: turn.id,
    input: turn.input,
    status: normalizeTaskStatus(turn.status),
    createdAt: turn.createdAt,
    ...(startedAt === undefined ? {} : { startedAt }),
    ...(completedAt === undefined ? {} : { completedAt }),
    ...(result === undefined ? {} : { result }),
    ...(error === undefined ? {} : { error }),
  }
}

/** Приводит сообщение задачи из GraphQL к доменному виду. */
const normalizeTaskMessage = (
  message: GraphqlAgentTaskMessage,
): AgentTaskMessage => ({
  id: message.id,
  role: normalizeMessageRole(message.role),
  text: message.text,
  createdAt: message.createdAt,
})

/** Приводит снимок задачи из GraphQL к доменному виду. */
const normalizeAgentTask = (task: GraphqlAgentTask): AgentTaskView => {
  const sessionId = normalizeOptionalString(task.sessionId)
  const activeTurnId = normalizeOptionalString(task.activeTurnId)
  const result = normalizeOptionalString(task.result)
  const error = normalizeTaskError(task.error)

  return {
    id: task.id,
    providerId: task.providerId,
    adapterId: task.adapterId,
    title: task.title,
    status: normalizeTaskStatus(task.status),
    ...(sessionId === undefined ? {} : { sessionId }),
    ...(activeTurnId === undefined ? {} : { activeTurnId }),
    ...(result === undefined ? {} : { result }),
    ...(error === undefined ? {} : { error }),
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    messages: task.messages.map(normalizeTaskMessage),
    turns: task.turns.map(normalizeTaskTurn),
  }
}

/** Приводит сохранённое событие задачи из GraphQL к доменному виду. */
const normalizeTaskEvent = (
  event: GraphqlAgentTaskEvent,
): AgentTaskEventView => {
  const turnId = normalizeOptionalString(event.turnId)

  return {
    id: event.id,
    sequence: event.sequence,
    taskId: event.taskId,
    ...(turnId === undefined ? {} : { turnId }),
    type: event.type,
    payload: event.payload,
    createdAt: event.createdAt,
  }
}

/** Загружает сохранённые задачи агентов для таск-менеджера. */
export async function fetchAgentTasks(
  signal?: AbortSignal,
): Promise<readonly AgentTaskView[]> {
  const data = await requestGraphql<{
    readonly agentTasks: readonly GraphqlAgentTask[]
  }>(AGENT_TASKS_QUERY, { limit: TASK_LIST_LIMIT }, signal)

  return data.agentTasks.map(normalizeAgentTask)
}

/** Загружает сохранённый журнал задач для восстановления карточек после перезагрузки. */
export async function fetchAgentTaskEvents(
  signal?: AbortSignal,
): Promise<readonly AgentTaskEventView[]> {
  const data = await requestGraphql<{
    readonly agentTaskEvents: readonly GraphqlAgentTaskEvent[]
  }>(
    AGENT_TASK_EVENTS_QUERY,
    { afterSequence: 0, limit: TASK_EVENT_LIMIT },
    signal,
  )

  return data.agentTaskEvents.map(normalizeTaskEvent)
}

/** Создаёт сохраняемую задачу и возвращает её снимок от runtime. */
export async function createAgentTask(
  input: CreateAgentTaskInput,
): Promise<AgentTaskView> {
  const data = await requestGraphql<{
    readonly createAgentTask: GraphqlAgentTask
  }>(CREATE_AGENT_TASK_MUTATION, {
    clientRequestId: input.clientRequestId,
    providerId: input.providerId,
    prompt: input.prompt,
    ...(input.title === undefined ? {} : { title: input.title }),
  })

  return normalizeAgentTask(data.createAgentTask)
}

/** Добавляет в задачу продолжение новым сообщением. */
export async function continueAgentTask(
  input: ContinueAgentTaskInput,
): Promise<AgentTaskView> {
  const data = await requestGraphql<{
    readonly continueAgentTask: GraphqlAgentTask
  }>(CONTINUE_AGENT_TASK_MUTATION, {
    clientRequestId: input.clientRequestId,
    taskId: input.taskId,
    prompt: input.prompt,
  })

  return normalizeAgentTask(data.continueAgentTask)
}

/** Отменяет задачу отдельной командой runtime. */
export async function cancelAgentTask(
  input: CancelAgentTaskInput,
): Promise<AgentTaskView> {
  const data = await requestGraphql<{
    readonly cancelAgentTask: GraphqlAgentTask
  }>(CANCEL_AGENT_TASK_MUTATION, {
    clientRequestId: input.clientRequestId,
    taskId: input.taskId,
  })

  return normalizeAgentTask(data.cancelAgentTask)
}

/** Передаёт runtime ответ на запрос подтверждения или ввода инструмента. */
export async function respondAgentRequest(
  input: RespondAgentRequestInput,
): Promise<AgentTaskView> {
  const data = await requestGraphql<{
    readonly respondAgentRequest: GraphqlAgentTask
  }>(RESPOND_AGENT_REQUEST_MUTATION, {
    clientRequestId: input.clientRequestId,
    taskId: input.taskId,
    requestId: input.requestId,
    response: input.response,
  })

  return normalizeAgentTask(data.respondAgentRequest)
}
