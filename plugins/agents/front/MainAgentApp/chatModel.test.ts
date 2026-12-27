import type { AgentActivityEvent, AgentDialogMessage } from '../api/contracts'
import {
  applyStreamEventToTurn,
  createHistoryTurns,
  createMainAgentTurn,
} from './chatModel'

type TestEvent = Partial<Omit<AgentActivityEvent, 'type' | 'payload'>> &
  Pick<AgentActivityEvent, 'type' | 'payload'>

/** Создаёт событие SSE-потока агента для проверки преобразования реплики. */
const createEvent = ({
  sequence,
  type,
  payload,
  ...overrides
}: TestEvent & { readonly sequence: number }): AgentActivityEvent => ({
  sequence,
  source: 'message',
  type,
  agentId: 'core-codex',
  conversationId: 'window-1',
  invocationId: 'inv-1',
  payload,
  createdAt: `2026-12-25T10:00:0${Math.min(sequence, 9)}.000Z`,
  ...overrides,
})

/** Применяет поток событий к реплике с исходным сообщением пользователя. */
const applyStream = (
  events: readonly AgentActivityEvent[],
  prompt = 'Проверь проект',
) =>
  events.reduce(
    (turn, event) => applyStreamEventToTurn(turn, event),
    createMainAgentTurn('turn-local', prompt),
  )

describe('chatModel', () => {
  it('накапливает дельты по itemId и заменяет их полным текстом завершения', () => {
    const turn = applyStream([
      createEvent({
        sequence: 1,
        type: 'item.delta',
        turnId: 'turn-1',
        itemId: 'msg-1',
        payload: { text: 'Го' },
      }),
      createEvent({
        sequence: 2,
        type: 'item.delta',
        turnId: 'turn-1',
        itemId: 'msg-1',
        payload: { text: 'тово' },
      }),
      createEvent({
        sequence: 3,
        type: 'item.completed',
        turnId: 'turn-1',
        itemId: 'msg-1',
        payload: { text: 'Готово' },
      }),
      createEvent({
        sequence: 4,
        type: 'message.completed',
        payload: { content: 'Готово' },
      }),
    ])

    expect(turn.status).toBe('succeeded')
    expect(turn.messages).toEqual([{ itemId: 'msg-1', text: 'Готово' }])
  })

  it('показывает вызов инструмента и результат его выполнения', () => {
    const turn = applyStream([
      createEvent({
        sequence: 1,
        type: 'item.started',
        turnId: 'turn-1',
        itemId: 'tool-1',
        itemType: 'commandExecution',
        payload: { name: 'shell', input: { command: 'ls' } },
      }),
      createEvent({
        sequence: 2,
        type: 'item.completed',
        turnId: 'turn-1',
        itemId: 'tool-1',
        itemType: 'commandExecution',
        payload: { output: { exitCode: 0, output: 'a.txt' }, isError: false },
      }),
      createEvent({
        sequence: 3,
        type: 'warning',
        turnId: 'turn-1',
        payload: { message: 'Модель не найдена' },
      }),
    ])

    expect(turn.activities).toHaveLength(2)
    expect(turn.activities[0]).toMatchObject({
      id: 'tool-1',
      title: 'shell',
      status: 'succeeded',
    })
    expect(turn.activities[0]?.detail).toContain('ls')
    expect(turn.activities[0]?.detail).toContain('a.txt')
    expect(turn.activities[1]).toEqual({
      id: 'warning:3',
      title: 'Предупреждение',
      detail: 'Модель не найдена',
      status: 'info',
    })
  })

  it('берёт итоговый текст из message.completed, если дельт не было', () => {
    const turn = applyStream([
      createEvent({
        sequence: 1,
        type: 'item.completed',
        turnId: 'turn-1',
        itemId: 'tool-1',
        payload: { output: { exitCode: 1 }, isError: true },
      }),
      createEvent({
        sequence: 2,
        type: 'message.completed',
        payload: { content: 'Финальный ответ' },
      }),
    ])

    expect(turn.messages).toEqual([
      { itemId: 'final', text: 'Финальный ответ' },
    ])
    expect(turn.activities[0]).toMatchObject({
      id: 'tool-1',
      status: 'failed',
    })
    expect(turn.status).toBe('succeeded')
  })

  it('переводит отмену и ошибку адаптера в разные статусы реплики', () => {
    const cancelled = applyStream([
      createEvent({
        sequence: 1,
        type: 'turn.completed',
        turnId: 'turn-1',
        payload: { status: 'cancelled' },
      }),
      createEvent({
        sequence: 2,
        type: 'message.failed',
        payload: { code: 'cancelled', message: 'Выполнение отменено' },
      }),
    ])

    const failed = applyStream([
      createEvent({
        sequence: 1,
        type: 'message.failed',
        payload: { code: 'adapter_error', message: 'Codex не запущен' },
      }),
    ])

    expect(cancelled.status).toBe('cancelled')
    expect(cancelled.error).toEqual({
      code: 'cancelled',
      message: 'Выполнение отменено',
    })
    expect(failed.status).toBe('failed')
    expect(failed.error).toEqual({
      code: 'adapter_error',
      message: 'Codex не запущен',
    })
  })

  it('применяет token.usage к ходу и сохраняет последнее значение по шагам', () => {
    const turn = applyStream([
      createEvent({
        sequence: 1,
        type: 'token.usage',
        turnId: 'turn-1',
        payload: {
          turn: {
            inputTokens: 27_600,
            cachedInputTokens: 26_500,
            cacheWriteInputTokens: 0,
            outputTokens: 296,
            reasoningOutputTokens: 160,
            totalTokens: 27_896,
          },
          step: {
            inputTokens: 27_600,
            cachedInputTokens: 26_500,
            outputTokens: 296,
            totalTokens: 27_896,
          },
          context: { tokens: 27_600, window: 122_000, estimated: false },
        },
      }),
      createEvent({
        sequence: 2,
        type: 'token.usage',
        turnId: 'turn-1',
        payload: {
          turn: {
            inputTokens: 31_000,
            cachedInputTokens: 27_000,
            outputTokens: 620,
            totalTokens: 31_620,
          },
          context: { tokens: 31_000, window: 122_000, estimated: false },
        },
      }),
    ])

    expect(turn.usage).toEqual({
      inputTokens: 31_000,
      cachedInputTokens: 27_000,
      outputTokens: 620,
      totalTokens: 31_620,
    })
    expect(turn.context).toEqual({
      tokens: 31_000,
      window: 122_000,
      estimated: false,
    })
  })

  it('применяет синтетическое token.usage без шага', () => {
    const turn = applyStream([
      createEvent({
        sequence: 1,
        type: 'token.usage',
        turnId: 'turn-1',
        payload: {
          turn: {
            inputTokens: 12_400,
            cachedInputTokens: 0,
            outputTokens: 0,
            totalTokens: 12_400,
          },
          context: { tokens: 12_400, window: null, estimated: true },
        },
      }),
    ])

    expect(turn.usage?.totalTokens).toBe(12_400)
    expect(turn.context).toEqual({
      tokens: 12_400,
      window: null,
      estimated: true,
    })
  })

  it('игнорирует битый payload token.usage', () => {
    const initial = createMainAgentTurn('turn-local', 'Проверь проект')
    const turn = applyStreamEventToTurn(
      initial,
      createEvent({
        sequence: 1,
        type: 'token.usage',
        turnId: 'turn-1',
        payload: {
          turn: { inputTokens: -1 },
          context: { tokens: 100, window: null, estimated: false },
        },
      }),
    )

    expect(turn).toBe(initial)
  })

  it('сохраняет расход хода при последующих событиях ответа', () => {
    const turn = applyStream([
      createEvent({
        sequence: 1,
        type: 'token.usage',
        turnId: 'turn-1',
        payload: {
          turn: {
            inputTokens: 100,
            cachedInputTokens: 50,
            outputTokens: 10,
            totalTokens: 110,
          },
          context: { tokens: 100, window: 1_000, estimated: false },
        },
      }),
      createEvent({
        sequence: 2,
        type: 'item.delta',
        turnId: 'turn-1',
        itemId: 'msg-1',
        payload: { text: 'Готово' },
      }),
    ])

    expect(turn.usage).toEqual({
      inputTokens: 100,
      cachedInputTokens: 50,
      outputTokens: 10,
      totalTokens: 110,
    })
    expect(turn.messages).toEqual([{ itemId: 'msg-1', text: 'Готово' }])
  })

  it('не добавляет расход к другим типам событий', () => {
    const turn = applyStream([
      createEvent({
        sequence: 1,
        type: 'item.delta',
        turnId: 'turn-1',
        itemId: 'msg-1',
        payload: { text: 'Привет' },
      }),
      createEvent({
        sequence: 2,
        type: 'message.completed',
        payload: { content: 'Привет' },
      }),
    ])

    expect(turn.usage).toBeUndefined()
    expect(turn.context).toBeUndefined()
  })

  it('преобразует историю диалога в ходы с репликой пользователя и ответом агента', () => {
    const messages: readonly AgentDialogMessage[] = [
      { role: 'user', text: 'Привет', createdAt: '2026-12-20T10:00:00.000Z' },
      {
        role: 'assistant',
        text: 'Здравствуйте',
        createdAt: '2026-12-20T10:01:00.000Z',
      },
      {
        role: 'user',
        text: 'Как дела?',
        createdAt: '2026-12-20T10:02:00.000Z',
      },
      {
        role: 'assistant',
        text: 'Отлично',
        createdAt: '2026-12-20T10:03:00.000Z',
      },
      {
        role: 'assistant',
        text: 'Продолжаю',
        createdAt: '2026-12-20T10:04:00.000Z',
      },
    ]

    const turns = createHistoryTurns(messages)

    expect(turns).toEqual([
      {
        id: 'history-0',
        prompt: 'Привет',
        messages: [{ itemId: 'history-1', text: 'Здравствуйте' }],
        activities: [],
        status: 'succeeded',
      },
      {
        id: 'history-2',
        prompt: 'Как дела?',
        messages: [
          { itemId: 'history-3', text: 'Отлично' },
          { itemId: 'history-4', text: 'Продолжаю' },
        ],
        activities: [],
        status: 'succeeded',
      },
    ])
  })

  it('создаёт ход для ответа агента, если история начинается не с реплики пользователя', () => {
    const turns = createHistoryTurns([
      {
        role: 'assistant',
        text: 'Начало диалога',
        createdAt: '2026-12-20T10:00:00.000Z',
      },
    ])

    expect(turns).toEqual([
      {
        id: 'history-0',
        prompt: '',
        messages: [{ itemId: 'history-0', text: 'Начало диалога' }],
        activities: [],
        status: 'succeeded',
      },
    ])
  })
})
