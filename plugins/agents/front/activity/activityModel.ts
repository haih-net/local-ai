import type {
  AgentActivityEvent,
  AgentJsonValue,
  AgentTaskEventView,
  AgentTaskView,
} from '../api/contracts'
import {
  readJsonBoolean,
  readJsonField,
  readJsonRecord,
  readJsonString,
} from '../api/payload'
import { readTokenUsagePayload } from '../usage'
import type { AgentTokenUsageView, TokenUsagePayload } from '../usage'
import type {
  ActivityError,
  ActivityItem,
  ActivityLogEntry,
  ActivityRequest,
  ActivitySnapshot,
  ActivityStatus,
  ActivityTurn,
} from './interfaces'

/** Максимальное количество запросов, которое хранит окно таск-менеджера. */
const MAX_REQUESTS = 50

/** Максимальное число записей журнала в одном запросе. */
const MAX_REQUEST_LOG = 200

/** Максимальное число записей журнала в одном ходе. */
const MAX_TURN_LOG = 100

/** Пустой снимок до прихода первых событий. */
export const EMPTY_ACTIVITY_SNAPSHOT: ActivitySnapshot = { requests: [] }

const STATUS_BY_VALUE: Readonly<Record<string, ActivityStatus>> = {
  queued: 'queued',
  running: 'running',
  inprogress: 'running',
  waiting: 'waiting',
  waiting_approval: 'waiting',
  waiting_input: 'waiting',
  completed: 'succeeded',
  succeeded: 'succeeded',
  failed: 'failed',
  error: 'failed',
  cancelled: 'cancelled',
  canceled: 'cancelled',
  interrupted: 'interrupted',
}

/** Определяет, выполняется ли запрос прямо сейчас. */
export const isActiveActivityStatus = (status: ActivityStatus): boolean =>
  status === 'queued' || status === 'running' || status === 'waiting'

/** Определяет, завершён ли запрос окончательно. */
const isTerminalActivityStatus = (status: ActivityStatus): boolean =>
  status === 'succeeded' ||
  status === 'failed' ||
  status === 'cancelled' ||
  status === 'interrupted'

/** Закрывает незавершённые ходы и элементы после терминального события запроса. */
const finishOpenEntries = (
  request: ActivityRequest,
  status: ActivityStatus,
): ActivityRequest => {
  if (!isTerminalActivityStatus(status)) {
    return request
  }

  const itemStatus: ActivityStatus = status === 'succeeded' ? 'unknown' : status

  return {
    ...request,
    turns: request.turns.map((turn) => {
      if (!isActiveActivityStatus(turn.status)) {
        return turn
      }

      return {
        ...turn,
        status,
        items: turn.items.map((item) =>
          isActiveActivityStatus(item.status)
            ? { ...item, status: itemStatus }
            : item,
        ),
      }
    }),
  }
}

/** Переводит строковый статус адаптера или задачи в общий статус интерфейса. */
const mapActivityStatus = (value: string | undefined): ActivityStatus => {
  if (value === undefined) {
    return 'unknown'
  }

  return STATUS_BY_VALUE[value.toLowerCase()] ?? 'unknown'
}

/** Читает нормализованную ошибку из полезной нагрузки события задачи. */
const readPayloadError = (
  payload: AgentJsonValue | undefined,
): ActivityError | undefined => {
  const record = readJsonRecord(readJsonField(payload, 'error'))

  if (record === undefined) {
    return undefined
  }

  const message = readJsonString(record, 'message')

  if (message === undefined) {
    return undefined
  }

  const code = readJsonString(record, 'code')
  const diagnostic = readJsonString(record, 'diagnostic')

  return {
    ...(code === undefined ? {} : { code }),
    message,
    ...(diagnostic === undefined ? {} : { diagnostic }),
  }
}

/** Закрывает ожидающие запросы взаимодействия после ответа пользователя. */
const resolveInteractionItems = (
  items: readonly ActivityItem[],
): readonly ActivityItem[] =>
  items.some((item) => item.kind === 'interaction' && item.status === 'waiting')
    ? items.map((item) =>
        item.kind === 'interaction' && item.status === 'waiting'
          ? { ...item, status: 'succeeded' }
          : item,
      )
    : items

/** Закрывает ожидающие подтверждения во всех ходах запроса. */
const resolveWaitingInteractions = (
  request: ActivityRequest,
): ActivityRequest => ({
  ...request,
  turns: request.turns.map((turn) => {
    const items = resolveInteractionItems(turn.items)

    return items === turn.items ? turn : { ...turn, items }
  }),
})

/** Возвращает ключ запроса сохраняемой задачи в снимке таск-менеджера. */
const getTaskRequestKey = (taskId: string): string => `task:${taskId}`

/** Возвращает ключ запроса, объединяющий события одного вызова или задачи. */
const getRequestKey = (event: AgentActivityEvent): string | undefined => {
  if (event.source === 'task') {
    const taskId = event.taskId ?? event.invocationId
    return taskId === undefined ? undefined : getTaskRequestKey(taskId)
  }

  const invocationId = event.invocationId ?? event.conversationId
  return invocationId === undefined ? undefined : `message:${invocationId}`
}

/** Создаёт запрос по первому полученному событию, если начало потока пропущено. */
const createActivityRequest = (
  event: AgentActivityEvent,
  key: string,
): ActivityRequest => {
  const id = event.taskId ?? event.invocationId ?? event.conversationId ?? key
  const shortId = id.slice(0, 8)

  return {
    key,
    source: event.source,
    id,
    ...(event.providerId === undefined ? {} : { providerId: event.providerId }),
    ...(event.conversationId === undefined
      ? {}
      : { conversationId: event.conversationId }),
    ...(event.taskId === undefined ? {} : { taskId: event.taskId }),
    title: event.source === 'task' ? `Задача ${shortId}` : `Запрос ${shortId}`,
    prompt: '',
    status: event.source === 'task' ? 'running' : 'queued',
    startedAt: event.createdAt,
    updatedAt: event.createdAt,
    turns: [],
    log: [],
    lastSequence: event.sequence,
  }
}

/** Создаёт элемент-сообщение агента с заданным текстом и статусом. */
const createMessageItem = (
  id: string,
  text: string,
  status: ActivityStatus,
  itemType?: string,
): ActivityItem => ({
  id,
  kind: 'message',
  title: 'Ответ агента',
  text,
  ...(itemType === undefined ? {} : { itemType }),
  status,
})

/** Создаёт служебную запись журнала с привязкой к событию. */
const createLogEntry = (
  event: AgentActivityEvent,
  type: string,
  message: string,
  payload: AgentJsonValue = event.payload,
): ActivityLogEntry => ({
  sequence: event.sequence,
  type,
  message,
  payload,
  createdAt: event.createdAt,
})

/** Добавляет запись в ограниченный журнал хода. */
const appendTurnLog = (
  log: readonly ActivityLogEntry[],
  entry: ActivityLogEntry,
): readonly ActivityLogEntry[] => [...log, entry].slice(-MAX_TURN_LOG)

/** Добавляет запись в ограниченный журнал запроса. */
const appendRequestLog = (
  log: readonly ActivityLogEntry[],
  entry: ActivityLogEntry,
): readonly ActivityLogEntry[] => [...log, entry].slice(-MAX_REQUEST_LOG)

/** Обновляет или добавляет ход запроса без изменения остальных ходов. */
const updateTurn = (
  request: ActivityRequest,
  turnId: string,
  event: AgentActivityEvent,
  update: (turn: ActivityTurn) => ActivityTurn,
): ActivityRequest => {
  const existing = request.turns.find((turn) => turn.id === turnId)
  const current: ActivityTurn = existing ?? {
    id: turnId,
    status: 'running',
    startedAt: event.createdAt,
    updatedAt: event.createdAt,
    items: [],
    log: [],
  }

  const next = update({ ...current, updatedAt: event.createdAt })

  return {
    ...request,
    turns:
      existing === undefined
        ? [...request.turns, next]
        : request.turns.map((turn) => (turn.id === turnId ? next : turn)),
  }
}

/** Обновляет или добавляет элемент выполнения внутри хода. */
const updateItem = (
  turn: ActivityTurn,
  itemId: string,
  create: () => ActivityItem,
  update: (item: ActivityItem) => ActivityItem,
): ActivityTurn => {
  const existing = turn.items.find((item) => item.id === itemId)
  const item = existing === undefined ? update(create()) : update(existing)

  return {
    ...turn,
    items:
      existing === undefined
        ? [...turn.items, item]
        : turn.items.map((candidate) =>
            candidate.id === itemId ? item : candidate,
          ),
  }
}

/** Применяет событие прямого сообщения к запросу и возвращает новое состояние. */
const applyMessageEvent = (
  request: ActivityRequest,
  event: AgentActivityEvent,
): ActivityRequest => {
  const turnId = event.turnId ?? request.id

  switch (event.type) {
    case 'message.accepted': {
      const text = readJsonString(event.payload, 'text') ?? ''

      return {
        ...request,
        prompt: text,
        title: text.length > 0 ? text : request.title,
        status: 'running',
      }
    }
    case 'turn.started':
      return updateTurn(request, turnId, event, (turn) => ({
        ...turn,
        status: 'running',
      }))
    case 'item.started': {
      const itemId = event.itemId ?? `${turnId}:item`
      const title =
        readJsonString(event.payload, 'name') ?? event.itemType ?? 'Инструмент'

      const input = readJsonField(event.payload, 'input')

      return updateTurn(request, turnId, event, (turn) =>
        updateItem(
          turn,
          itemId,
          () => ({
            id: itemId,
            kind: event.itemType === 'agentMessage' ? 'message' : 'tool',
            title,
            text: '',
            ...(event.itemType === undefined
              ? {}
              : { itemType: event.itemType }),
            ...(input === undefined ? {} : { input }),
            status: 'running',
          }),
          (item) => ({ ...item, status: 'running' }),
        ),
      )
    }
    case 'item.delta': {
      const itemId = event.itemId ?? `${turnId}:assistant`
      const delta = readJsonString(event.payload, 'text') ?? ''

      return updateTurn(request, turnId, event, (turn) =>
        updateItem(
          turn,
          itemId,
          () => createMessageItem(itemId, delta, 'running', event.itemType),
          (item) => ({ ...item, text: item.text + delta, status: 'running' }),
        ),
      )
    }
    case 'item.completed': {
      const itemId = event.itemId ?? `${turnId}:item`
      const text = readJsonString(event.payload, 'text')
      const output = readJsonField(event.payload, 'output')
      const isError = readJsonBoolean(event.payload, 'isError') === true

      return updateTurn(request, turnId, event, (turn) =>
        updateItem(
          turn,
          itemId,
          () =>
            text !== undefined
              ? createMessageItem(itemId, text, 'succeeded', event.itemType)
              : {
                  id: itemId,
                  kind: 'tool',
                  title: event.itemType ?? 'Инструмент',
                  text: '',
                  ...(event.itemType === undefined
                    ? {}
                    : { itemType: event.itemType }),
                  ...(output === undefined ? {} : { output }),
                  status: isError ? 'failed' : 'succeeded',
                  isError,
                },
          (item) =>
            text !== undefined
              ? { ...item, kind: 'message', text, status: 'succeeded' }
              : {
                  ...item,
                  ...(output === undefined ? {} : { output }),
                  status: isError ? 'failed' : 'succeeded',
                  isError,
                },
        ),
      )
    }
    case 'interaction.requested': {
      const kind = readJsonString(event.payload, 'kind')
      const requestId =
        readJsonString(event.payload, 'requestId') ??
        event.itemId ??
        `${turnId}:interaction`

      const isInput = kind === 'input'
      const title = isInput ? 'Требуется ввод' : 'Требуется подтверждение'
      const text = isInput
        ? (readJsonString(event.payload, 'prompt') ?? '')
        : (readJsonString(event.payload, 'title') ?? '')

      const details = readJsonField(event.payload, 'details')

      return {
        ...updateTurn(request, turnId, event, (turn) =>
          updateItem(
            turn,
            requestId,
            () => ({
              id: requestId,
              kind: 'interaction',
              title,
              text,
              interactionKind: isInput ? 'input' : 'approval',
              ...(details === undefined ? {} : { input: details }),
              status: 'waiting',
            }),
            (item) => ({ ...item, status: 'waiting' }),
          ),
        ),
        status: 'waiting',
      }
    }
    case 'session.changed': {
      const sessionId = readJsonString(event.payload, 'sessionId')

      return sessionId === undefined ? request : { ...request, sessionId }
    }
    case 'progress':
    case 'warning': {
      const message = readJsonString(event.payload, 'message') ?? ''
      const entry = createLogEntry(event, event.type, message)

      if (event.turnId === undefined || event.turnId === request.id) {
        return { ...request, log: appendRequestLog(request.log, entry) }
      }

      return updateTurn(request, event.turnId, event, (turn) => ({
        ...turn,
        log: appendTurnLog(turn.log, entry),
      }))
    }
    case 'turn.completed': {
      const status = mapActivityStatus(readJsonString(event.payload, 'status'))

      return updateTurn(request, turnId, event, (turn) => ({
        ...turn,
        status,
      }))
    }
    case 'message.completed': {
      const content = readJsonString(event.payload, 'content')
      const sessionId = readJsonString(event.payload, 'sessionId')

      return {
        ...finishOpenEntries(request, 'succeeded'),
        status: 'succeeded',
        finishedAt: event.createdAt,
        ...(content === undefined ? {} : { result: content }),
        ...(sessionId === undefined ? {} : { sessionId }),
      }
    }
    case 'message.failed': {
      const code = readJsonString(event.payload, 'code')
      const message =
        readJsonString(event.payload, 'message') ??
        'Выполнение завершилось ошибкой'

      const diagnostic = readJsonString(event.payload, 'diagnostic')
      const status: ActivityStatus =
        code === 'cancelled' || code === 'interrupted' ? code : 'failed'

      return {
        ...finishOpenEntries(request, status),
        status,
        finishedAt: event.createdAt,
        error: {
          ...(code === undefined ? {} : { code }),
          message,
          ...(diagnostic === undefined ? {} : { diagnostic }),
        },
      }
    }
    case 'task.event':
    case 'token.usage':
      return request
  }
}

/** Применяет вложенное событие сохраняемой задачи к запросу таск-менеджера. */
const applyTaskEvent = (
  request: ActivityRequest,
  event: AgentActivityEvent,
): ActivityRequest => {
  const envelope = readJsonRecord(event.payload)
  const eventType =
    typeof envelope?.eventType === 'string' ? envelope.eventType : 'task.event'

  const payload = envelope?.payload
  const turnId = event.turnId ?? request.id

  switch (eventType) {
    case 'task.created':
      return {
        ...request,
        status: mapActivityStatus(readJsonString(payload, 'status')),
      }
    case 'message.added': {
      const text = readJsonString(payload, 'text') ?? ''
      const role = readJsonString(payload, 'role') ?? 'user'

      if (role === 'user') {
        return {
          ...request,
          prompt:
            request.prompt.length === 0 ? text : `${request.prompt}\n${text}`,
          title:
            request.prompt.length === 0 && text.length > 0
              ? text
              : request.title,
        }
      }

      const messageId =
        readJsonString(payload, 'messageId') ??
        `${turnId}:assistant:${event.sequence}`

      return updateTurn(request, turnId, event, (turn) =>
        updateItem(
          turn,
          messageId,
          () => createMessageItem(messageId, text, 'succeeded'),
          (item) => ({ ...item, text, status: 'succeeded' }),
        ),
      )
    }
    case 'assistant.delta': {
      const delta = readJsonString(payload, 'text') ?? ''
      const itemId = `${turnId}:assistant`

      return updateTurn(request, turnId, event, (turn) =>
        updateItem(
          turn,
          itemId,
          () => createMessageItem(itemId, delta, 'running'),
          (item) => ({ ...item, text: item.text + delta, status: 'running' }),
        ),
      )
    }
    case 'tool.call': {
      const toolCallId =
        readJsonString(payload, 'toolCallId') ??
        `${turnId}:tool:${event.sequence}`

      const title = readJsonString(payload, 'name') ?? 'Инструмент'
      const input = readJsonField(payload, 'input')

      return updateTurn(request, turnId, event, (turn) =>
        updateItem(
          turn,
          toolCallId,
          () => ({
            id: toolCallId,
            kind: 'tool',
            title,
            text: '',
            ...(input === undefined ? {} : { input }),
            status: 'running',
          }),
          (item) => ({ ...item, status: 'running' }),
        ),
      )
    }
    case 'tool.result': {
      const toolCallId =
        readJsonString(payload, 'toolCallId') ??
        `${turnId}:tool:${event.sequence}`

      const output = readJsonField(payload, 'output')
      const isError = readJsonBoolean(payload, 'isError') === true
      const status: ActivityStatus = isError ? 'failed' : 'succeeded'

      return updateTurn(request, turnId, event, (turn) =>
        updateItem(
          turn,
          toolCallId,
          () => ({
            id: toolCallId,
            kind: 'tool',
            title: 'Инструмент',
            text: '',
            ...(output === undefined ? {} : { output }),
            status,
            isError,
          }),
          (item) => ({
            ...item,
            ...(output === undefined ? {} : { output }),
            status,
            isError,
          }),
        ),
      )
    }
    case 'approval.requested':
    case 'input.requested': {
      const isInput = eventType === 'input.requested'
      const requestId =
        readJsonString(payload, 'requestId') ?? `${turnId}:interaction`

      const text = isInput
        ? (readJsonString(payload, 'prompt') ?? '')
        : (readJsonString(payload, 'title') ?? '')

      const details = readJsonField(payload, 'details')

      return {
        ...updateTurn(request, turnId, event, (turn) =>
          updateItem(
            turn,
            requestId,
            () => ({
              id: requestId,
              kind: 'interaction',
              title: isInput ? 'Требуется ввод' : 'Требуется подтверждение',
              text,
              interactionKind: isInput ? 'input' : 'approval',
              ...(details === undefined ? {} : { input: details }),
              status: 'waiting',
            }),
            (item) => ({ ...item, status: 'waiting' }),
          ),
        ),
        status: 'waiting',
      }
    }
    case 'turn.status_changed': {
      const status = mapActivityStatus(readJsonString(payload, 'status'))

      return updateTurn(request, turnId, event, (turn) => ({
        ...turn,
        status,
        items:
          status === 'queued' || status === 'running'
            ? resolveInteractionItems(turn.items)
            : turn.items,
      }))
    }
    case 'task.status_changed': {
      const status = mapActivityStatus(readJsonString(payload, 'status'))
      const error = readPayloadError(payload)
      const activeTurnId = readJsonString(payload, 'activeTurnId')

      const next: ActivityRequest = {
        ...finishOpenEntries(request, status),
        status,
        ...(activeTurnId === undefined ? {} : { activeTurnId }),
        ...(error === undefined ? {} : { error }),
        ...(isTerminalActivityStatus(status)
          ? { finishedAt: event.createdAt }
          : {}),
      }

      return status === 'queued' || status === 'running'
        ? resolveWaitingInteractions(next)
        : next
    }
    case 'session.changed': {
      const sessionId = readJsonString(payload, 'sessionId')

      return sessionId === undefined ? request : { ...request, sessionId }
    }
    case 'progress':
    case 'system.warning': {
      const message = readJsonString(payload, 'message') ?? ''
      const entry = createLogEntry(event, eventType, message, payload)

      return updateTurn(request, turnId, event, (turn) => ({
        ...turn,
        log: appendTurnLog(turn.log, entry),
      }))
    }
    default:
      return {
        ...request,
        log: appendRequestLog(
          request.log,
          createLogEntry(event, eventType, eventType),
        ),
      }
  }
}

/** Строит пустую проекцию сохраняемой задачи перед применением снимка runtime. */
const createTaskRequest = (task: AgentTaskView): ActivityRequest => ({
  key: getTaskRequestKey(task.id),
  source: 'task',
  id: task.id,
  taskId: task.id,
  providerId: task.providerId,
  title: task.title,
  prompt: '',
  status: 'unknown',
  startedAt: task.createdAt,
  updatedAt: task.createdAt,
  turns: [],
  log: [],
  lastSequence: 0,
})

/** Собирает текст запроса задачи из сообщений пользователя. */
const deriveTaskPrompt = (task: AgentTaskView): string =>
  task.messages
    .filter((message) => message.role === 'user')
    .map((message) => message.text)
    .join('\n')

/** Обновляет ходы проекции статусами, временем и итогами из снимка задачи. */
const mergeTaskTurns = (
  turns: readonly ActivityTurn[],
  task: AgentTaskView,
): readonly ActivityTurn[] => {
  const next: ActivityTurn[] = [...turns]

  for (const turn of task.turns) {
    const status = mapActivityStatus(turn.status)
    const index = next.findIndex((candidate) => candidate.id === turn.id)
    const existing = index === -1 ? undefined : next[index]
    const startedAt = turn.startedAt ?? turn.createdAt
    const updatedAt = turn.completedAt ?? turn.startedAt ?? turn.createdAt

    if (existing === undefined) {
      next.push({
        id: turn.id,
        status,
        startedAt,
        updatedAt,
        items:
          turn.result === undefined
            ? []
            : [
                createMessageItem(
                  `${turn.id}:result`,
                  turn.result,
                  status === 'succeeded' ? 'succeeded' : status,
                ),
              ],
        log: [],
      })
      continue
    }

    next[index] = {
      ...existing,
      status,
      updatedAt:
        updatedAt > existing.updatedAt ? updatedAt : existing.updatedAt,
    }
  }

  return next
}

/** Применяет авторитетный снимок задачи к проекции, сохраняя детали событий. */
const applyAuthoritativeTaskSnapshot = (
  request: ActivityRequest,
  task: AgentTaskView,
): ActivityRequest => {
  const status = mapActivityStatus(task.status)
  const prompt = deriveTaskPrompt(task)
  const active = isActiveActivityStatus(status)
  const error = active ? undefined : (task.error ?? request.error)
  const {
    error: _previousError,
    finishedAt: _previousFinishedAt,
    activeTurnId: _previousActiveTurnId,
    ...base
  } = request

  const merged: ActivityRequest = {
    ...base,
    key: getTaskRequestKey(task.id),
    source: 'task',
    id: task.id,
    taskId: task.id,
    providerId: task.providerId,
    title: task.title.length > 0 ? task.title : request.title,
    prompt: prompt.length > 0 ? prompt : request.prompt,
    status,
    startedAt:
      request.startedAt.length > 0 ? request.startedAt : task.createdAt,
    updatedAt: task.updatedAt,
    turns: mergeTaskTurns(request.turns, task),
    ...(task.sessionId === undefined ? {} : { sessionId: task.sessionId }),
    ...(task.activeTurnId === undefined
      ? {}
      : { activeTurnId: task.activeTurnId }),
    ...(task.result === undefined ? {} : { result: task.result }),
    ...(error === undefined ? {} : { error }),
    ...(isTerminalActivityStatus(status) ? { finishedAt: task.updatedAt } : {}),
  }

  return status === 'waiting' ? merged : resolveWaitingInteractions(merged)
}

/** Дополняет более свежую живую проекцию недостающими полями снимка задачи. */
const fillTaskSnapshotGaps = (
  request: ActivityRequest,
  task: AgentTaskView,
): ActivityRequest => {
  const prompt = deriveTaskPrompt(task)

  return {
    ...request,
    ...(task.title.length === 0 ? {} : { title: task.title }),
    ...(request.prompt.length === 0 && prompt.length > 0 ? { prompt } : {}),
    ...(request.providerId === undefined && task.providerId.length > 0
      ? { providerId: task.providerId }
      : {}),
    ...(request.sessionId === undefined && task.sessionId !== undefined
      ? { sessionId: task.sessionId }
      : {}),
    ...(request.activeTurnId === undefined && task.activeTurnId !== undefined
      ? { activeTurnId: task.activeTurnId }
      : {}),
    ...(request.result === undefined && task.result !== undefined
      ? { result: task.result }
      : {}),
  }
}

/** Обновляет проекцию задачи авторитетным снимком runtime после действия пользователя. */
export const applyTaskSnapshot = (
  snapshot: ActivitySnapshot,
  task: AgentTaskView,
): ActivitySnapshot => {
  const key = getTaskRequestKey(task.id)
  const existing = snapshot.requests.find((request) => request.key === key)
  const request =
    existing === undefined
      ? applyAuthoritativeTaskSnapshot(createTaskRequest(task), task)
      : existing.updatedAt > task.updatedAt
        ? fillTaskSnapshotGaps(existing, task)
        : applyAuthoritativeTaskSnapshot(existing, task)

  const requests =
    existing === undefined
      ? [...snapshot.requests, request]
      : snapshot.requests.map((candidate) =>
          candidate.key === key ? request : candidate,
        )

  return { requests: limitRequests(requests) }
}

/** Преобразует сохранённое событие задачи в событие общего потока для проекции. */
const taskEventToActivityEvent = (
  event: AgentTaskEventView,
): AgentActivityEvent => ({
  sequence: event.sequence,
  source: 'task',
  type: 'task.event',
  taskId: event.taskId,
  ...(event.turnId === undefined ? {} : { turnId: event.turnId }),
  payload: { eventType: event.type, payload: event.payload },
  createdAt: event.createdAt,
})

/** Дополняет более свежую проекцию недостающими полями восстановленного запроса. */
const fillRequestGaps = (
  request: ActivityRequest,
  hydrated: ActivityRequest,
): ActivityRequest => ({
  ...request,
  ...(hydrated.title.length > 0 ? { title: hydrated.title } : {}),
  ...(request.prompt.length === 0 && hydrated.prompt.length > 0
    ? { prompt: hydrated.prompt }
    : {}),
  ...(request.providerId === undefined && hydrated.providerId !== undefined
    ? { providerId: hydrated.providerId }
    : {}),
  ...(request.sessionId === undefined && hydrated.sessionId !== undefined
    ? { sessionId: hydrated.sessionId }
    : {}),
  ...(request.activeTurnId === undefined && hydrated.activeTurnId !== undefined
    ? { activeTurnId: hydrated.activeTurnId }
    : {}),
  ...(request.result === undefined && hydrated.result !== undefined
    ? { result: hydrated.result }
    : {}),
  ...(request.usage === undefined && hydrated.usage !== undefined
    ? { usage: hydrated.usage }
    : {}),
  ...(request.context === undefined && hydrated.context !== undefined
    ? { context: hydrated.context }
    : {}),
})

/** Переносит расход и контекст живой проекции в восстановленный запрос. */
const carryLiveTokenUsage = (
  hydrated: ActivityRequest,
  live: ActivityRequest,
): ActivityRequest => {
  const turns = hydrated.turns.map((turn) => {
    const liveTurn = live.turns.find((candidate) => candidate.id === turn.id)

    if (
      liveTurn === undefined ||
      (liveTurn.usage === undefined && liveTurn.context === undefined)
    ) {
      return turn
    }

    return {
      ...turn,
      ...(turn.usage === undefined && liveTurn.usage !== undefined
        ? { usage: liveTurn.usage }
        : {}),
      ...(turn.context === undefined && liveTurn.context !== undefined
        ? { context: liveTurn.context }
        : {}),
    }
  })

  return {
    ...hydrated,
    turns,
    ...(hydrated.usage === undefined && live.usage !== undefined
      ? { usage: live.usage }
      : {}),
    ...(hydrated.context === undefined && live.context !== undefined
      ? { context: live.context }
      : {}),
  }
}

/** Объединяет восстановленный запрос задачи с уже собранным живым снимком. */
const mergeHydratedRequest = (
  snapshot: ActivitySnapshot,
  hydrated: ActivityRequest,
): ActivitySnapshot => {
  const existing = snapshot.requests.find(
    (request) => request.key === hydrated.key,
  )

  if (existing === undefined) {
    return {
      requests: [...snapshot.requests, { ...hydrated, lastSequence: 0 }],
    }
  }

  if (existing.updatedAt >= hydrated.updatedAt) {
    return {
      requests: snapshot.requests.map((request) =>
        request.key === hydrated.key
          ? fillRequestGaps(request, hydrated)
          : request,
      ),
    }
  }

  return {
    requests: snapshot.requests.map((request) =>
      request.key === hydrated.key
        ? { ...carryLiveTokenUsage(hydrated, request), lastSequence: 0 }
        : request,
    ),
  }
}

/** Восстанавливает сохраняемые задачи и их журнал при запуске таск-менеджера. */
export const hydrateActivitySnapshot = (
  snapshot: ActivitySnapshot,
  tasks: readonly AgentTaskView[],
  events: readonly AgentTaskEventView[],
): ActivitySnapshot => {
  if (tasks.length === 0 && events.length === 0) {
    return snapshot
  }

  let projection: ActivitySnapshot = EMPTY_ACTIVITY_SNAPSHOT

  for (const event of events) {
    projection = applyActivityEvent(projection, taskEventToActivityEvent(event))
  }

  const hydrated = tasks.reduce<ActivitySnapshot>(
    (current, task) => applyTaskSnapshot(current, task),
    projection,
  ).requests

  if (hydrated.length === 0) {
    return snapshot
  }

  let next = snapshot

  for (const request of hydrated) {
    next = mergeHydratedRequest(next, request)
  }

  return { requests: limitRequests(next.requests) }
}

/** Определяет, что событие уже учтено в проекции запроса. */
const isDuplicateActivityEvent = (
  request: ActivityRequest,
  event: AgentActivityEvent,
): boolean => {
  if (request.source === 'task') {
    return event.createdAt < request.updatedAt
  }

  return event.sequence <= request.lastSequence
}

/** Дополняет запрос временем и идентификаторами из события живого потока. */
const withEventMetadata = (
  request: ActivityRequest,
  event: AgentActivityEvent,
): ActivityRequest => ({
  ...request,
  updatedAt: event.createdAt,
  lastSequence: Math.max(request.lastSequence, event.sequence),
  ...(event.providerId === undefined ? {} : { providerId: event.providerId }),
  ...(event.conversationId === undefined
    ? {}
    : { conversationId: event.conversationId }),
  ...(event.taskId === undefined ? {} : { taskId: event.taskId }),
})

/** Складывает необязательный компонент расхода по ходам, если он задан хотя бы в одном. */
const sumOptionalUsage = (
  usages: readonly AgentTokenUsageView[],
  key: 'cacheWriteInputTokens' | 'reasoningOutputTokens',
): number | undefined => {
  const values = usages.flatMap((usage) => {
    const value = usage[key]

    return value === undefined ? [] : [value]
  })

  return values.length === 0
    ? undefined
    : values.reduce((total, value) => total + value, 0)
}

/** Считает покомпонентную сумму расхода по всем ходам запроса. */
const sumTurnUsage = (
  turns: readonly ActivityTurn[],
): AgentTokenUsageView | undefined => {
  const usages = turns.flatMap((turn) =>
    turn.usage === undefined ? [] : [turn.usage],
  )

  if (usages.length === 0) {
    return undefined
  }

  const cacheWriteInputTokens = sumOptionalUsage(
    usages,
    'cacheWriteInputTokens',
  )

  const reasoningOutputTokens = sumOptionalUsage(
    usages,
    'reasoningOutputTokens',
  )

  return {
    inputTokens: usages.reduce((total, usage) => total + usage.inputTokens, 0),
    cachedInputTokens: usages.reduce(
      (total, usage) => total + usage.cachedInputTokens,
      0,
    ),
    ...(cacheWriteInputTokens === undefined ? {} : { cacheWriteInputTokens }),
    outputTokens: usages.reduce(
      (total, usage) => total + usage.outputTokens,
      0,
    ),
    ...(reasoningOutputTokens === undefined ? {} : { reasoningOutputTokens }),
    totalTokens: usages.reduce((total, usage) => total + usage.totalTokens, 0),
  }
}

/** Применяет расход шага к ходу и пересчитывает расход и контекст всего запроса. */
const applyTokenUsage = (
  request: ActivityRequest,
  event: AgentActivityEvent,
  payload: TokenUsagePayload,
): ActivityRequest => {
  const turnId = event.turnId ?? request.id

  const updated = updateTurn(request, turnId, event, (turn) => ({
    ...turn,
    usage: payload.turn,
    context: payload.context,
  }))

  const usage = sumTurnUsage(updated.turns)

  return {
    ...updated,
    ...(usage === undefined ? {} : { usage }),
    context: payload.context,
  }
}

/** Применяет одно событие живого потока к запросу независимо от источника. */
const updateActivityRequest = (
  request: ActivityRequest,
  event: AgentActivityEvent,
): ActivityRequest => {
  if (event.type === 'token.usage') {
    const payload = readTokenUsagePayload(event.payload)

    if (payload === undefined) {
      return request
    }

    return applyTokenUsage(withEventMetadata(request, event), event, payload)
  }

  const base = withEventMetadata(request, event)
  const next =
    event.source === 'task'
      ? applyTaskEvent(base, event)
      : applyMessageEvent(base, event)

  return request.status === 'unknown' && next.status === 'unknown'
    ? { ...next, status: 'running' }
    : next
}

/** Ограничивает снимок числом запросов, сохраняя активные и самые свежие. */
const limitRequests = (
  requests: readonly ActivityRequest[],
): readonly ActivityRequest[] => {
  if (requests.length <= MAX_REQUESTS) {
    return requests
  }

  const ordered = [...requests].sort((left, right) => {
    const leftActive = isActiveActivityStatus(left.status) ? 1 : 0
    const rightActive = isActiveActivityStatus(right.status) ? 1 : 0

    if (leftActive !== rightActive) {
      return leftActive - rightActive
    }

    return left.updatedAt.localeCompare(right.updatedAt)
  })

  const keep = new Set(
    ordered.slice(-MAX_REQUESTS).map((request) => request.key),
  )

  return requests.filter((request) => keep.has(request.key))
}

/** Применяет событие общего потока к снимку таск-менеджера. */
export const applyActivityEvent = (
  snapshot: ActivitySnapshot,
  event: AgentActivityEvent,
): ActivitySnapshot => {
  const key = getRequestKey(event)

  if (key === undefined) {
    return snapshot
  }

  const existing = snapshot.requests.find((request) => request.key === key)
  if (existing !== undefined && isDuplicateActivityEvent(existing, event)) {
    return snapshot
  }

  const request = updateActivityRequest(
    existing === undefined ? createActivityRequest(event, key) : existing,
    event,
  )

  const requests =
    existing === undefined
      ? [...snapshot.requests, request]
      : snapshot.requests.map((candidate) =>
          candidate.key === key ? request : candidate,
        )

  return { requests: limitRequests(requests) }
}

/** Помечает незавершённые запросы устаревшими после разрыва живого потока. */
export const markStaleActivityRequests = (
  snapshot: ActivitySnapshot,
): ActivitySnapshot => ({
  requests: snapshot.requests.map((request) =>
    isActiveActivityStatus(request.status)
      ? { ...request, status: 'unknown' }
      : request,
  ),
})

/** Возвращает запросы: активные сверху, затем по времени последнего обновления. */
export const listActivityRequests = (
  snapshot: ActivitySnapshot,
): readonly ActivityRequest[] =>
  [...snapshot.requests].sort((left, right) => {
    const leftActive = isActiveActivityStatus(left.status) ? 0 : 1
    const rightActive = isActiveActivityStatus(right.status) ? 0 : 1

    if (leftActive !== rightActive) {
      return leftActive - rightActive
    }

    return right.updatedAt.localeCompare(left.updatedAt)
  })
