import type {
  AgentActivityEvent,
  AgentTaskEventView,
  AgentTaskView,
} from '../api/contracts'
import {
  applyActivityEvent,
  applyTaskSnapshot,
  EMPTY_ACTIVITY_SNAPSHOT,
  hydrateActivitySnapshot,
  listActivityRequests,
  markStaleActivityRequests,
} from './activityModel'
import type { ActivitySnapshot } from './interfaces'

type TestEvent = Partial<Omit<AgentActivityEvent, 'type' | 'payload'>> &
  Pick<AgentActivityEvent, 'type' | 'payload'>

/** Создаёт событие таск-менеджера с предсказуемыми значениями по умолчанию. */
const createEvent = ({
  sequence,
  type,
  payload,
  ...overrides
}: TestEvent & { readonly sequence: number }): AgentActivityEvent => ({
  sequence,
  source: 'message',
  type,
  providerId: 'core-codex',
  conversationId: 'window-1',
  invocationId: 'inv-1',
  payload,
  createdAt: `2026-12-25T10:00:0${Math.min(sequence, 9)}.000Z`,
  ...overrides,
})

/** Применяет последовательность событий к пустому снимку. */
const applyEvents = (events: readonly AgentActivityEvent[]): ActivitySnapshot =>
  events.reduce(
    (snapshot, event) => applyActivityEvent(snapshot, event),
    EMPTY_ACTIVITY_SNAPSHOT,
  )

describe('activityModel', () => {
  it('собирает прямой запрос с ходами, инструментом и результатом', () => {
    const snapshot = applyEvents([
      createEvent({
        sequence: 1,
        type: 'message.accepted',
        turnId: 'inv-1',
        payload: { text: 'Проверь файлы' },
      }),
      createEvent({
        sequence: 2,
        type: 'session.changed',
        turnId: 'inv-1',
        payload: { sessionId: 'session-1' },
      }),
      createEvent({
        sequence: 3,
        type: 'warning',
        turnId: 'inv-1',
        payload: { message: 'Модель не найдена' },
      }),
      createEvent({
        sequence: 4,
        type: 'turn.started',
        turnId: 'turn-1',
        payload: { status: 'inProgress' },
      }),
      createEvent({
        sequence: 5,
        type: 'item.started',
        turnId: 'turn-1',
        itemId: 'tool-1',
        itemType: 'commandExecution',
        payload: { name: 'shell', input: { command: 'ls' } },
      }),
      createEvent({
        sequence: 6,
        type: 'item.completed',
        turnId: 'turn-1',
        itemId: 'tool-1',
        itemType: 'commandExecution',
        payload: { output: { exitCode: 0, output: 'a.txt' }, isError: false },
      }),
      createEvent({
        sequence: 7,
        type: 'item.delta',
        turnId: 'turn-1',
        itemId: 'msg-1',
        itemType: 'agentMessage',
        payload: { text: 'Го' },
      }),
      createEvent({
        sequence: 8,
        type: 'item.delta',
        turnId: 'turn-1',
        itemId: 'msg-1',
        itemType: 'agentMessage',
        payload: { text: 'тово' },
      }),
      createEvent({
        sequence: 9,
        type: 'item.completed',
        turnId: 'turn-1',
        itemId: 'msg-1',
        itemType: 'agentMessage',
        payload: { text: 'Готово' },
      }),
      createEvent({
        sequence: 10,
        type: 'turn.completed',
        turnId: 'turn-1',
        payload: { status: 'completed' },
      }),
      createEvent({
        sequence: 11,
        type: 'message.completed',
        turnId: 'inv-1',
        payload: { content: 'Готово', sessionId: 'session-1' },
      }),
    ])

    expect(snapshot.requests).toHaveLength(1)
    const request = snapshot.requests[0]

    expect(request).toMatchObject({
      source: 'message',
      providerId: 'core-codex',
      conversationId: 'window-1',
      prompt: 'Проверь файлы',
      status: 'succeeded',
      result: 'Готово',
      sessionId: 'session-1',
    })
    expect(request?.turns).toHaveLength(1)
    expect(request?.turns[0]?.status).toBe('succeeded')
    expect(request?.log).toHaveLength(1)
    expect(request?.log[0]?.message).toBe('Модель не найдена')

    const items = request?.turns[0]?.items ?? []

    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({
      kind: 'tool',
      title: 'shell',
      input: { command: 'ls' },
      output: { exitCode: 0, output: 'a.txt' },
      status: 'succeeded',
    })
    expect(items[1]).toMatchObject({
      kind: 'message',
      text: 'Готово',
      status: 'succeeded',
    })
  })

  it('разделяет параллельные запросы окна и curl по invocationId', () => {
    const started = applyEvents([
      createEvent({
        sequence: 1,
        type: 'message.accepted',
        invocationId: 'ui-inv',
        conversationId: 'window-1',
        payload: { text: 'Из окна' },
      }),
      createEvent({
        sequence: 2,
        type: 'message.accepted',
        invocationId: 'curl-inv',
        conversationId: 'curl-1',
        payload: { text: 'Из curl' },
      }),
    ])

    expect(
      listActivityRequests(started).map((request) => request.prompt),
    ).toEqual(['Из curl', 'Из окна'])

    const finished = applyActivityEvent(
      started,
      createEvent({
        sequence: 3,
        type: 'message.completed',
        invocationId: 'curl-inv',
        conversationId: 'curl-1',
        payload: { content: 'Ответ curl' },
      }),
    )

    expect(
      listActivityRequests(finished).map((request) => ({
        prompt: request.prompt,
        status: request.status,
      })),
    ).toEqual([
      { prompt: 'Из окна', status: 'running' },
      { prompt: 'Из curl', status: 'succeeded' },
    ])
  })

  it('различает отмену и ошибку адаптера', () => {
    const snapshot = applyEvents([
      createEvent({
        sequence: 1,
        type: 'message.accepted',
        invocationId: 'cancelled-inv',
        payload: { text: 'Отмени меня' },
      }),
      createEvent({
        sequence: 2,
        type: 'message.failed',
        invocationId: 'cancelled-inv',
        payload: { code: 'cancelled', message: 'Выполнение отменено' },
      }),
      createEvent({
        sequence: 3,
        type: 'message.accepted',
        invocationId: 'failed-inv',
        payload: { text: 'Сломайся' },
      }),
      createEvent({
        sequence: 4,
        type: 'message.failed',
        invocationId: 'failed-inv',
        payload: { code: 'adapter_error', message: 'Codex не запущен' },
      }),
    ])

    expect(
      snapshot.requests.map((request) => ({
        status: request.status,
        code: request.error?.code,
      })),
    ).toEqual([
      { status: 'cancelled', code: 'cancelled' },
      { status: 'failed', code: 'adapter_error' },
    ])
  })

  it('отражает события сохраняемой задачи из task.event', () => {
    const snapshot = applyEvents([
      createEvent({
        sequence: 1,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: { eventType: 'task.created', payload: { status: 'queued' } },
      }),
      createEvent({
        sequence: 2,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: {
          eventType: 'message.added',
          payload: { role: 'user', text: 'Проверь журнал' },
        },
      }),
      createEvent({
        sequence: 3,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: {
          eventType: 'turn.status_changed',
          payload: { status: 'running' },
        },
      }),
      createEvent({
        sequence: 4,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: {
          eventType: 'tool.call',
          payload: {
            name: 'shell',
            input: { command: 'pwd' },
            toolCallId: 't-1',
          },
        },
      }),
      createEvent({
        sequence: 5,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: {
          eventType: 'tool.result',
          payload: {
            output: { text: '/project' },
            isError: false,
            toolCallId: 't-1',
          },
        },
      }),
      createEvent({
        sequence: 6,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: {
          eventType: 'task.status_changed',
          payload: { status: 'succeeded' },
        },
      }),
    ])

    expect(snapshot.requests).toHaveLength(1)
    const request = snapshot.requests[0]

    expect(request).toMatchObject({
      source: 'task',
      taskId: 'task-1',
      prompt: 'Проверь журнал',
      status: 'succeeded',
    })
    expect(request?.turns[0]?.items[0]).toMatchObject({
      kind: 'tool',
      title: 'shell',
      output: { text: '/project' },
      status: 'succeeded',
    })
  })

  it('помечает незавершённые запросы устаревшими после разрыва связи', () => {
    const snapshot = applyEvents([
      createEvent({
        sequence: 1,
        type: 'message.accepted',
        payload: { text: 'Долгий запрос' },
      }),
    ])

    expect(markStaleActivityRequests(snapshot).requests[0]?.status).toBe(
      'unknown',
    )
  })
})

/** Расход токенов хода из контракта token.usage без необязательных полей. */
const USAGE_SIMPLE = {
  inputTokens: 27_600,
  cachedInputTokens: 26_500,
  outputTokens: 296,
  totalTokens: 27_896,
}

/** Расход токенов второго хода с необязательными компонентами. */
const USAGE_SECOND = {
  inputTokens: 41_200,
  cachedInputTokens: 39_800,
  cacheWriteInputTokens: 1_200,
  outputTokens: 540,
  reasoningOutputTokens: 220,
  totalTokens: 41_740,
}

/** Контекст последнего шага из контракта token.usage. */
const CONTEXT_FIRST = {
  tokens: 27_600,
  window: 122_000,
  estimated: false,
}

/** Контекст последнего шага второго хода. */
const CONTEXT_SECOND = {
  tokens: 41_200,
  window: 122_000,
  estimated: true,
}

describe('расход токенов token.usage', () => {
  it('обновляет расход и контекст хода и запроса для прямого сообщения', () => {
    const snapshot = applyEvents([
      createEvent({
        sequence: 1,
        type: 'message.accepted',
        invocationId: 'inv-1',
        payload: { text: 'Проверь проект' },
      }),
      createEvent({
        sequence: 2,
        type: 'turn.started',
        invocationId: 'inv-1',
        turnId: 'turn-1',
        payload: { status: 'inProgress' },
      }),
      createEvent({
        sequence: 3,
        type: 'token.usage',
        invocationId: 'inv-1',
        turnId: 'turn-1',
        payload: { turn: USAGE_SIMPLE, context: CONTEXT_FIRST },
      }),
    ])

    const request = snapshot.requests[0]

    expect(request?.turns).toHaveLength(1)
    expect(request?.turns[0]?.usage).toEqual(USAGE_SIMPLE)
    expect(request?.turns[0]?.context).toEqual(CONTEXT_FIRST)
    expect(request?.usage).toEqual(USAGE_SIMPLE)
    expect(request?.context).toEqual(CONTEXT_FIRST)
  })

  it('применяет token.usage задачи без конверта task.event', () => {
    const snapshot = applyEvents([
      createEvent({
        sequence: 1,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: { eventType: 'task.created', payload: { status: 'running' } },
      }),
      createEvent({
        sequence: 2,
        source: 'task',
        type: 'token.usage',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: { turn: USAGE_SIMPLE, context: CONTEXT_FIRST },
      }),
    ])

    const request = snapshot.requests[0]

    expect(request?.source).toBe('task')
    expect(request?.turns[0]?.usage).toEqual(USAGE_SIMPLE)
    expect(request?.turns[0]?.context).toEqual(CONTEXT_FIRST)
    expect(request?.usage).toEqual(USAGE_SIMPLE)
    expect(request?.context).toEqual(CONTEXT_FIRST)
  })

  it('перезаписывает расход хода последним шагом и не удваивает сумму', () => {
    const snapshot = applyEvents([
      createEvent({
        sequence: 1,
        type: 'message.accepted',
        invocationId: 'inv-1',
        payload: { text: 'Проверь проект' },
      }),
      createEvent({
        sequence: 2,
        type: 'token.usage',
        invocationId: 'inv-1',
        turnId: 'turn-1',
        payload: {
          turn: {
            inputTokens: 12_000,
            cachedInputTokens: 10_000,
            outputTokens: 150,
            totalTokens: 12_150,
          },
          context: { tokens: 12_000, window: 122_000, estimated: false },
        },
      }),
      createEvent({
        sequence: 3,
        type: 'token.usage',
        invocationId: 'inv-1',
        turnId: 'turn-1',
        payload: { turn: USAGE_SIMPLE, context: CONTEXT_FIRST },
      }),
    ])

    const request = snapshot.requests[0]

    expect(request?.turns).toHaveLength(1)
    expect(request?.turns[0]?.usage).toEqual(USAGE_SIMPLE)
    expect(request?.usage).toEqual(USAGE_SIMPLE)
  })

  it('суммирует расход по ходам и берёт контекст последнего события', () => {
    const snapshot = applyEvents([
      createEvent({
        sequence: 1,
        type: 'message.accepted',
        invocationId: 'inv-1',
        payload: { text: 'Проверь проект' },
      }),
      createEvent({
        sequence: 2,
        type: 'token.usage',
        invocationId: 'inv-1',
        turnId: 'turn-1',
        payload: { turn: USAGE_SIMPLE, context: CONTEXT_FIRST },
      }),
      createEvent({
        sequence: 3,
        type: 'token.usage',
        invocationId: 'inv-1',
        turnId: 'turn-2',
        payload: { turn: USAGE_SECOND, context: CONTEXT_SECOND },
      }),
    ])

    const request = snapshot.requests[0]

    expect(request?.turns).toHaveLength(2)
    expect(request?.turns[0]?.usage).toEqual(USAGE_SIMPLE)
    expect(request?.turns[1]?.usage).toEqual(USAGE_SECOND)
    expect(request?.usage).toEqual({
      inputTokens: 68_800,
      cachedInputTokens: 66_300,
      cacheWriteInputTokens: 1_200,
      outputTokens: 836,
      reasoningOutputTokens: 220,
      totalTokens: 69_636,
    })
    expect(request?.context).toEqual(CONTEXT_SECOND)
  })

  it('не добавляет событие token.usage в журнал и элементы', () => {
    const snapshot = applyEvents([
      createEvent({
        sequence: 1,
        type: 'message.accepted',
        invocationId: 'inv-1',
        payload: { text: 'Проверь проект' },
      }),
      createEvent({
        sequence: 2,
        type: 'token.usage',
        invocationId: 'inv-1',
        turnId: 'turn-1',
        payload: { turn: USAGE_SIMPLE, context: CONTEXT_FIRST },
      }),
    ])

    const request = snapshot.requests[0]

    expect(request?.log).toEqual([])
    expect(request?.turns[0]?.log).toEqual([])
    expect(request?.turns[0]?.items).toEqual([])
  })

  it('игнорирует событие token.usage с битым payload', () => {
    const started = applyEvents([
      createEvent({
        sequence: 1,
        type: 'message.accepted',
        invocationId: 'inv-1',
        payload: { text: 'Проверь проект' },
      }),
    ])

    const broken = applyActivityEvent(
      started,
      createEvent({
        sequence: 2,
        type: 'token.usage',
        invocationId: 'inv-1',
        turnId: 'turn-1',
        payload: { turn: { inputTokens: 'много' }, context: null },
      }),
    )

    expect(broken.requests[0]).toBe(started.requests[0])
    expect(broken.requests[0]?.turns).toEqual([])
    expect(broken.requests[0]?.usage).toBeUndefined()
  })
})

/** Создаёт снимок сохраняемой задачи для проверки проекции таск-менеджера. */
const createTaskSnapshot = (
  overrides: Partial<AgentTaskView> = {},
): AgentTaskView => ({
  id: 'task-1',
  providerId: 'agent-1',
  adapterId: 'core-codex',
  title: 'Проверь журнал',
  status: 'running',
  turns: [],
  messages: [],
  createdAt: '2026-12-27T10:00:00.000Z',
  updatedAt: '2026-12-27T10:00:01.000Z',
  ...overrides,
})

/** Создаёт сохранённое событие задачи для восстановления проекции. */
const createTaskEvent = (
  sequence: number,
  type: string,
  payload: AgentTaskEventView['payload'],
  overrides: Partial<AgentTaskEventView> = {},
): AgentTaskEventView => ({
  id: `event-${sequence}`,
  sequence,
  taskId: 'task-1',
  turnId: 'turn-1',
  type,
  payload,
  createdAt: '2026-12-27T10:00:00.000Z',
  ...overrides,
})

describe('гидратация сохраняемых задач', () => {
  it('восстанавливает задачу с журналом, подтверждением и итогом после перезагрузки', () => {
    const snapshot = hydrateActivitySnapshot(
      EMPTY_ACTIVITY_SNAPSHOT,
      [
        createTaskSnapshot({
          status: 'waiting_approval',
          activeTurnId: 'turn-1',
          sessionId: 'session-1',
          messages: [
            {
              id: 'message-1',
              role: 'user',
              text: 'Проверь журнал',
              createdAt: '2026-12-27T10:00:00.000Z',
            },
          ],
          turns: [
            {
              id: 'turn-1',
              input: 'Проверь журнал',
              status: 'waiting_approval',
              createdAt: '2026-12-27T10:00:00.000Z',
              startedAt: '2026-12-27T10:00:00.500Z',
            },
          ],
        }),
      ],
      [
        createTaskEvent(1, 'task.created', { status: 'queued' }),
        createTaskEvent(2, 'message.added', {
          role: 'user',
          text: 'Проверь журнал',
        }),
        createTaskEvent(3, 'turn.status_changed', { status: 'running' }),
        createTaskEvent(4, 'tool.call', {
          name: 'shell',
          toolCallId: 'tool-1',
          input: { command: 'ls' },
        }),
        createTaskEvent(5, 'tool.result', {
          toolCallId: 'tool-1',
          output: { text: 'a.txt' },
          isError: false,
        }),
        createTaskEvent(6, 'approval.requested', {
          requestId: 'approval-1',
          title: 'Выполнить команду',
          details: { command: 'rm -rf tmp' },
        }),
      ],
    )

    expect(snapshot.requests).toHaveLength(1)
    const request = snapshot.requests[0]

    expect(request).toMatchObject({
      source: 'task',
      taskId: 'task-1',
      providerId: 'agent-1',
      title: 'Проверь журнал',
      prompt: 'Проверь журнал',
      status: 'waiting',
      activeTurnId: 'turn-1',
      sessionId: 'session-1',
      lastSequence: 0,
    })
    expect(request?.turns[0]?.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'interaction',
          id: 'approval-1',
          interactionKind: 'approval',
          title: 'Требуется подтверждение',
          text: 'Выполнить команду',
          input: { command: 'rm -rf tmp' },
          status: 'waiting',
        }),
        expect.objectContaining({
          kind: 'tool',
          title: 'shell',
          status: 'succeeded',
        }),
      ]),
    )
  })

  it('не перезаписывает сохранённой задачей более свежую живую проекцию', () => {
    const live = applyEvents([
      createEvent({
        sequence: 1,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: { eventType: 'task.created', payload: { status: 'queued' } },
        createdAt: '2026-12-27T10:00:30.000Z',
      }),
      createEvent({
        sequence: 2,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: {
          eventType: 'task.status_changed',
          payload: { status: 'succeeded', error: null },
        },
        createdAt: '2026-12-27T10:00:40.000Z',
      }),
    ])

    const hydrated = hydrateActivitySnapshot(
      live,
      [createTaskSnapshot({ status: 'running' })],
      [createTaskEvent(1, 'task.created', { status: 'queued' })],
    )

    expect(hydrated.requests[0]).toMatchObject({
      status: 'succeeded',
      title: 'Проверь журнал',
    })
  })

  it('применяет снимок runtime после действия и не откатывает более свежие события', () => {
    const continued = applyTaskSnapshot(EMPTY_ACTIVITY_SNAPSHOT, {
      ...createTaskSnapshot({ status: 'queued' }),
      updatedAt: '2026-12-27T10:01:00.000Z',
    })

    expect(continued.requests[0]).toMatchObject({
      source: 'task',
      status: 'queued',
      title: 'Проверь журнал',
    })

    const stale = applyTaskSnapshot(continued, {
      ...createTaskSnapshot({ status: 'failed' }),
      title: 'Новое имя',
      updatedAt: '2026-12-27T10:00:30.000Z',
    })

    expect(stale.requests[0]).toMatchObject({
      status: 'queued',
      title: 'Новое имя',
    })
  })

  it('различает ошибку адаптера и отмену задачи в событиях runtime', () => {
    const snapshot = applyEvents([
      createEvent({
        sequence: 1,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: { eventType: 'task.created', payload: { status: 'queued' } },
      }),
      createEvent({
        sequence: 2,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: {
          eventType: 'task.status_changed',
          payload: {
            status: 'failed',
            error: {
              code: 'adapter_error',
              message: 'Процесс завершился',
              diagnostic: 'stderr',
            },
          },
        },
      }),
    ])

    expect(snapshot.requests[0]).toMatchObject({
      status: 'failed',
      error: {
        code: 'adapter_error',
        message: 'Процесс завершился',
        diagnostic: 'stderr',
      },
    })

    const cancelled = applyEvents([
      createEvent({
        sequence: 1,
        source: 'task',
        type: 'task.event',
        taskId: 'task-2',
        turnId: 'turn-2',
        payload: { eventType: 'task.created', payload: { status: 'queued' } },
      }),
      createEvent({
        sequence: 2,
        source: 'task',
        type: 'task.event',
        taskId: 'task-2',
        turnId: 'turn-2',
        payload: {
          eventType: 'task.status_changed',
          payload: { status: 'cancelled', error: null },
        },
      }),
    ])

    expect(cancelled.requests[0]?.status).toBe('cancelled')
  })

  it('закрывает ожидающее подтверждение после ответа пользователя', () => {
    const snapshot = applyEvents([
      createEvent({
        sequence: 1,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: {
          eventType: 'approval.requested',
          payload: { requestId: 'approval-1', title: 'Запустить тесты' },
        },
      }),
    ])

    expect(snapshot.requests[0]?.status).toBe('waiting')
    expect(snapshot.requests[0]?.turns[0]?.items[0]).toMatchObject({
      kind: 'interaction',
      status: 'waiting',
    })

    const resolved = applyEvents([
      createEvent({
        sequence: 1,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: {
          eventType: 'approval.requested',
          payload: { requestId: 'approval-1', title: 'Запустить тесты' },
        },
      }),
      createEvent({
        sequence: 2,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        payload: {
          eventType: 'task.status_changed',
          payload: { status: 'running' },
        },
      }),
    ])

    expect(resolved.requests[0]?.turns[0]?.items[0]).toMatchObject({
      kind: 'interaction',
      status: 'succeeded',
    })
  })
})

describe('сохранение расхода токенов при снимках и гидрации', () => {
  it('не теряет расход и контекст при применении снимка задачи', () => {
    const live = applyEvents([
      createEvent({
        sequence: 1,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        createdAt: '2026-12-27T10:00:00.000Z',
        payload: { eventType: 'task.created', payload: { status: 'running' } },
      }),
      createEvent({
        sequence: 2,
        source: 'task',
        type: 'token.usage',
        taskId: 'task-1',
        turnId: 'turn-1',
        createdAt: '2026-12-27T10:00:02.000Z',
        payload: { turn: USAGE_SIMPLE, context: CONTEXT_FIRST },
      }),
    ])

    const newerTask = createTaskSnapshot({
      status: 'succeeded',
      updatedAt: '2026-12-27T10:00:05.000Z',
      turns: [
        {
          id: 'turn-1',
          input: 'Проверь журнал',
          status: 'succeeded',
          createdAt: '2026-12-27T10:00:00.000Z',
          completedAt: '2026-12-27T10:00:05.000Z',
        },
      ],
    })

    const applied = applyTaskSnapshot(live, newerTask).requests[0]

    expect(applied?.usage).toEqual(USAGE_SIMPLE)
    expect(applied?.context).toEqual(CONTEXT_FIRST)
    expect(applied?.turns[0]?.usage).toEqual(USAGE_SIMPLE)
    expect(applied?.turns[0]?.context).toEqual(CONTEXT_FIRST)

    const staleTask = createTaskSnapshot({
      updatedAt: '2026-12-27T09:59:00.000Z',
      turns: [
        {
          id: 'turn-1',
          input: 'Проверь журнал',
          status: 'running',
          createdAt: '2026-12-27T09:58:00.000Z',
        },
      ],
    })

    const filled = applyTaskSnapshot(live, staleTask).requests[0]

    expect(filled?.usage).toEqual(USAGE_SIMPLE)
    expect(filled?.context).toEqual(CONTEXT_FIRST)
    expect(filled?.turns[0]?.usage).toEqual(USAGE_SIMPLE)
  })

  it('не теряет живой расход, когда восстановленная задача новее', () => {
    const live = applyEvents([
      createEvent({
        sequence: 1,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        createdAt: '2026-12-27T10:00:00.000Z',
        payload: { eventType: 'task.created', payload: { status: 'running' } },
      }),
      createEvent({
        sequence: 2,
        source: 'task',
        type: 'token.usage',
        taskId: 'task-1',
        turnId: 'turn-1',
        createdAt: '2026-12-27T10:00:02.000Z',
        payload: { turn: USAGE_SIMPLE, context: CONTEXT_FIRST },
      }),
    ])

    const hydrated = hydrateActivitySnapshot(
      live,
      [
        createTaskSnapshot({
          status: 'succeeded',
          updatedAt: '2026-12-27T10:00:05.000Z',
          turns: [
            {
              id: 'turn-1',
              input: 'Проверь журнал',
              status: 'succeeded',
              createdAt: '2026-12-27T10:00:00.000Z',
              completedAt: '2026-12-27T10:00:05.000Z',
            },
          ],
        }),
      ],
      [createTaskEvent(1, 'task.created', { status: 'running' })],
    )

    const request = hydrated.requests[0]

    expect(request?.usage).toEqual(USAGE_SIMPLE)
    expect(request?.context).toEqual(CONTEXT_FIRST)
    expect(request?.turns[0]?.usage).toEqual(USAGE_SIMPLE)
    expect(request?.turns[0]?.context).toEqual(CONTEXT_FIRST)
  })

  it('не теряет живой расход, когда живая проекция новее восстановленной', () => {
    const live = applyEvents([
      createEvent({
        sequence: 1,
        source: 'task',
        type: 'task.event',
        taskId: 'task-1',
        turnId: 'turn-1',
        createdAt: '2026-12-27T10:00:00.000Z',
        payload: { eventType: 'task.created', payload: { status: 'running' } },
      }),
      createEvent({
        sequence: 2,
        source: 'task',
        type: 'token.usage',
        taskId: 'task-1',
        turnId: 'turn-1',
        createdAt: '2026-12-27T10:00:04.000Z',
        payload: { turn: USAGE_SIMPLE, context: CONTEXT_FIRST },
      }),
    ])

    const hydrated = hydrateActivitySnapshot(
      live,
      [
        createTaskSnapshot({
          status: 'running',
          updatedAt: '2026-12-27T10:00:01.000Z',
          turns: [
            {
              id: 'turn-1',
              input: 'Проверь журнал',
              status: 'running',
              createdAt: '2026-12-27T10:00:00.000Z',
            },
          ],
        }),
      ],
      [createTaskEvent(1, 'task.created', { status: 'running' })],
    )

    const request = hydrated.requests[0]

    expect(request?.usage).toEqual(USAGE_SIMPLE)
    expect(request?.context).toEqual(CONTEXT_FIRST)
    expect(request?.turns[0]?.usage).toEqual(USAGE_SIMPLE)
    expect(request?.turns[0]?.context).toEqual(CONTEXT_FIRST)
  })
})
