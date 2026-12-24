import type { AgentJsonValue } from '../api/contracts'
import { readTokenUsagePayload } from './readTokenUsagePayload'

/** Создаёт расход хода с возможностью подменить или добавить поля. */
const createTurn = (
  overrides: Readonly<Record<string, AgentJsonValue>> = {},
): Record<string, AgentJsonValue> => ({
  inputTokens: 27_600,
  cachedInputTokens: 26_500,
  cacheWriteInputTokens: 0,
  outputTokens: 296,
  reasoningOutputTokens: 160,
  totalTokens: 27_896,
  ...overrides,
})

/** Создаёт контекст шага с возможностью подменить или добавить поля. */
const createContext = (
  overrides: Readonly<Record<string, AgentJsonValue>> = {},
): Record<string, AgentJsonValue> => ({
  tokens: 27_600,
  window: 122_000,
  estimated: false,
  ...overrides,
})

/** Создаёт полный payload события token.usage. */
const createPayload = (): Record<string, AgentJsonValue> => ({
  turn: createTurn(),
  step: {
    inputTokens: 27_600,
    cachedInputTokens: 26_500,
    outputTokens: 296,
    totalTokens: 27_896,
  },
  context: createContext(),
})

describe('readTokenUsagePayload', () => {
  it('разбирает полный payload с шагом, ходом и контекстом', () => {
    expect(readTokenUsagePayload(createPayload())).toEqual({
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
    })
  })

  it('допускает синтетическое событие без шага и без необязательных полей', () => {
    const payload: Record<string, AgentJsonValue> = {
      turn: {
        inputTokens: 12_400,
        cachedInputTokens: 0,
        outputTokens: 0,
        totalTokens: 12_400,
      },
      context: { tokens: 12_400, window: null, estimated: true },
    }

    expect(readTokenUsagePayload(payload)).toEqual({
      turn: {
        inputTokens: 12_400,
        cachedInputTokens: 0,
        outputTokens: 0,
        totalTokens: 12_400,
      },
      context: { tokens: 12_400, window: null, estimated: true },
    })
  })

  it.each<readonly [string, AgentJsonValue | undefined]>([
    ['не объект', null],
    ['массив', []],
    ['без хода', { context: { tokens: 1, window: 2, estimated: false } }],
    [
      'без контекста',
      {
        turn: {
          inputTokens: 1,
          cachedInputTokens: 0,
          outputTokens: 0,
          totalTokens: 1,
        },
      },
    ],
  ])('игнорирует неполный payload: %s', (_case, payload) => {
    expect(readTokenUsagePayload(payload)).toBeUndefined()
  })

  it.each<readonly [string, Readonly<Record<string, AgentJsonValue>>]>([
    ['отрицательный вход', { inputTokens: -1 }],
    ['бесконечный выход', { outputTokens: Number.POSITIVE_INFINITY }],
    ['строковое число', { inputTokens: '27600' }],
    ['битый размер записи в кеш', { cacheWriteInputTokens: -5 }],
    ['битые размышления', { reasoningOutputTokens: '160' }],
  ])('отбрасывает битый расход хода: %s', (_case, override) => {
    const payload = createPayload()
    payload.turn = createTurn(override)

    expect(readTokenUsagePayload(payload)).toBeUndefined()
  })

  it('отбрасывает битый шаг, включая null', () => {
    const brokenStep = createPayload()
    brokenStep.step = { inputTokens: 1 }

    expect(readTokenUsagePayload(brokenStep)).toBeUndefined()

    const nullStep = createPayload()
    nullStep.step = null

    expect(readTokenUsagePayload(nullStep)).toBeUndefined()
  })

  it.each<readonly [string, Readonly<Record<string, AgentJsonValue>>]>([
    ['нулевое окно', { window: 0 }],
    ['отрицательное окно', { window: -1 }],
    ['не булева оценка', { estimated: 'нет' }],
    ['отрицательный размер контекста', { tokens: -1 }],
  ])('отбрасывает битый контекст: %s', (_case, override) => {
    const payload = createPayload()
    payload.context = createContext(override)

    expect(readTokenUsagePayload(payload)).toBeUndefined()
  })

  it('отбрасывает контекст без поля окна', () => {
    const payload = createPayload()
    payload.context = { tokens: 100, estimated: false }

    expect(readTokenUsagePayload(payload)).toBeUndefined()
  })
})
