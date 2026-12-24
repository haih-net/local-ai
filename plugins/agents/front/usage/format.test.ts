import {
  buildContextUsageDetails,
  buildTurnUsageDetails,
  computeContextPercent,
  formatCompactTokenCount,
  formatContextUsage,
  formatFullTokenCount,
  formatTurnUsage,
} from './format'
import type { AgentContextView, AgentTokenUsageView } from './interfaces'

/** Создаёт расход хода по умолчанию из контракта token.usage. */
const createUsage = (
  overrides: Partial<AgentTokenUsageView> = {},
): AgentTokenUsageView => ({
  inputTokens: 27_600,
  cachedInputTokens: 26_500,
  outputTokens: 296,
  totalTokens: 27_896,
  ...overrides,
})

/** Создаёт контекст шага по умолчанию из контракта token.usage. */
const createContext = (
  overrides: Partial<AgentContextView> = {},
): AgentContextView => ({
  tokens: 27_600,
  window: 122_000,
  estimated: false,
  ...overrides,
})

describe('formatCompactTokenCount', () => {
  it('оставляет небольшие значения без единицы измерения', () => {
    expect(formatCompactTokenCount(296)).toBe('296')
  })

  it('сокращает тысячи и миллионы с одним знаком после запятой', () => {
    expect(formatCompactTokenCount(27_600)).toBe('27,6 тыс.')
    expect(formatCompactTokenCount(122_000)).toBe('122 тыс.')
    expect(formatCompactTokenCount(1_200_000)).toBe('1,2 млн')
  })

  it('округляет почти целую тысячу до следующей единицы', () => {
    expect(formatCompactTokenCount(999_950)).toBe('1 млн')
  })
})

describe('formatFullTokenCount', () => {
  it('разделяет разряды пробелами', () => {
    expect(formatFullTokenCount(27_600)).toBe('27 600')
    expect(formatFullTokenCount(1_200_000)).toBe('1 200 000')
    expect(formatFullTokenCount(296)).toBe('296')
  })
})

describe('computeContextPercent', () => {
  it('округляет долю окна до целых процентов', () => {
    expect(computeContextPercent(27_600, 122_000)).toBe(23)
  })

  it('ограничивает процент диапазоном 0..100', () => {
    expect(computeContextPercent(200_000, 122_000)).toBe(100)
    expect(computeContextPercent(0, 122_000)).toBe(0)
  })

  it('не считает процент без известного окна', () => {
    expect(computeContextPercent(27_600, null)).toBeUndefined()
  })
})

describe('formatContextUsage', () => {
  it('показывает токены, окно и процент', () => {
    expect(formatContextUsage(createContext())).toBe(
      '27,6 тыс. / 122 тыс. (23%)',
    )
  })

  it('показывает только токены, если окно неизвестно', () => {
    expect(formatContextUsage(createContext({ window: null }))).toBe(
      '27,6 тыс.',
    )
  })

  it('помечает локальную оценку знаком приближения', () => {
    expect(
      formatContextUsage(createContext({ tokens: 12_400, estimated: true })),
    ).toBe('≈ 12,4 тыс. / 122 тыс. (10%)')
    expect(
      formatContextUsage(
        createContext({ tokens: 27_600, window: null, estimated: true }),
      ),
    ).toBe('≈ 27,6 тыс.')
  })
})

describe('formatTurnUsage', () => {
  it('показывает вход, кеш и выход через косую черту', () => {
    expect(formatTurnUsage(createUsage())).toBe('27,6 тыс. / 26,5 тыс. / 296')
  })
})

describe('buildTurnUsageDetails', () => {
  it('показывает полные числа, необязательные поля и пояснение о кеше', () => {
    const details = buildTurnUsageDetails(
      createUsage({ cacheWriteInputTokens: 0, reasoningOutputTokens: 160 }),
    )

    expect(details.rows).toEqual([
      { id: 'input', label: 'Вход', value: '27 600' },
      { id: 'cached', label: 'Кеш', value: '26 500' },
      { id: 'cacheWrite', label: 'Запись в кеш', value: '0' },
      { id: 'output', label: 'Выход', value: '296' },
      { id: 'reasoning', label: 'Размышления', value: '160' },
      { id: 'total', label: 'Всего', value: '27 896' },
    ])
    expect(details.note).toBe('вход включает кеш; кеш — из них')
  })

  it('не показывает строки необязательных полей, если данных нет', () => {
    const details = buildTurnUsageDetails(createUsage())

    expect(details.rows.map((row) => row.id)).toEqual([
      'input',
      'cached',
      'output',
      'total',
    ])
  })
})

describe('buildContextUsageDetails', () => {
  it('показывает полные токены, окно и процент', () => {
    const details = buildContextUsageDetails(createContext())

    expect(details.rows).toEqual([
      { id: 'tokens', label: 'Контекст', value: '27 600' },
      { id: 'window', label: 'Окно', value: '122 000' },
      { id: 'percent', label: 'Заполнено', value: '23%' },
    ])
    expect(details.note).toBeUndefined()
  })

  it('пропускает окно и процент при неизвестном окне', () => {
    const details = buildContextUsageDetails(createContext({ window: null }))

    expect(details.rows).toEqual([
      { id: 'tokens', label: 'Контекст', value: '27 600' },
    ])
  })

  it('отмечает локальную оценку в пояснении', () => {
    const details = buildContextUsageDetails(createContext({ estimated: true }))

    expect(details.note).toBe('значение оценено локально')
  })
})
