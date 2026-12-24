import type {
  AgentContextView,
  AgentTokenUsageView,
  TokenUsageDetailRow,
  TokenUsageDetails,
} from './interfaces'

const THOUSAND = 1_000
const MILLION = 1_000_000

/** Добавляет единицу измерения к масштабированному числу с одним знаком после запятой. */
const formatScaledCount = (value: number, suffix: string): string => {
  const rounded = Math.round(value * 10) / 10
  const [integerPart = '0', fractionPart = '0'] = rounded.toFixed(1).split('.')

  return fractionPart === '0'
    ? `${integerPart} ${suffix}`
    : `${integerPart},${fractionPart} ${suffix}`
}

/** Форматирует число токенов компактно: «27,6 тыс.», «122 тыс.», «1,2 млн», «296». */
export const formatCompactTokenCount = (tokens: number): string => {
  if (tokens < THOUSAND) {
    return String(Math.round(tokens))
  }

  if (tokens < MILLION) {
    const roundedThousands = Math.round((tokens / THOUSAND) * 10) / 10

    if (roundedThousands >= THOUSAND) {
      return formatScaledCount(tokens / MILLION, 'млн')
    }

    return formatScaledCount(tokens / THOUSAND, 'тыс.')
  }

  return formatScaledCount(tokens / MILLION, 'млн')
}

/** Форматирует число токенов с разделителями разрядов: «27 600». */
export const formatFullTokenCount = (tokens: number): string =>
  String(Math.round(tokens)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')

/** Считает долю заполнения окна в процентах 0..100; без окна процента нет. */
export const computeContextPercent = (
  tokens: number,
  window: number | null,
): number | undefined => {
  if (window === null || window <= 0) {
    return undefined
  }

  const percent = Math.round((tokens / window) * 100)

  return Math.min(100, Math.max(0, percent))
}

/** Форматирует строку контекста: «27,6 тыс. / 122 тыс. (23%)». */
export const formatContextUsage = (context: AgentContextView): string => {
  const prefix = context.estimated ? '≈ ' : ''
  const tokens = formatCompactTokenCount(context.tokens)
  const percent = computeContextPercent(context.tokens, context.window)

  if (context.window === null || percent === undefined) {
    return `${prefix}${tokens}`
  }

  return `${prefix}${tokens} / ${formatCompactTokenCount(context.window)} (${percent}%)`
}

/** Форматирует расход хода компактно: вход / кеш / выход. */
export const formatTurnUsage = (usage: AgentTokenUsageView): string =>
  `${formatCompactTokenCount(usage.inputTokens)} / ${formatCompactTokenCount(usage.cachedInputTokens)} / ${formatCompactTokenCount(usage.outputTokens)}`

/** Собирает строки тултипа и пояснение к расходу хода. */
export const buildTurnUsageDetails = (
  usage: AgentTokenUsageView,
): TokenUsageDetails => {
  const rows: TokenUsageDetailRow[] = [
    {
      id: 'input',
      label: 'Вход',
      value: formatFullTokenCount(usage.inputTokens),
    },
    {
      id: 'cached',
      label: 'Кеш',
      value: formatFullTokenCount(usage.cachedInputTokens),
    },
  ]

  if (usage.cacheWriteInputTokens !== undefined) {
    rows.push({
      id: 'cacheWrite',
      label: 'Запись в кеш',
      value: formatFullTokenCount(usage.cacheWriteInputTokens),
    })
  }

  rows.push({
    id: 'output',
    label: 'Выход',
    value: formatFullTokenCount(usage.outputTokens),
  })

  if (usage.reasoningOutputTokens !== undefined) {
    rows.push({
      id: 'reasoning',
      label: 'Размышления',
      value: formatFullTokenCount(usage.reasoningOutputTokens),
    })
  }

  rows.push({
    id: 'total',
    label: 'Всего',
    value: formatFullTokenCount(usage.totalTokens),
  })

  return { rows, note: 'вход включает кеш; кеш — из них' }
}

/** Собирает строки тултипа контекста: токены, окно и процент заполнения. */
export const buildContextUsageDetails = (
  context: AgentContextView,
): TokenUsageDetails => {
  const rows: TokenUsageDetailRow[] = [
    {
      id: 'tokens',
      label: 'Контекст',
      value: formatFullTokenCount(context.tokens),
    },
  ]

  if (context.window !== null) {
    rows.push({
      id: 'window',
      label: 'Окно',
      value: formatFullTokenCount(context.window),
    })
  }

  const percent = computeContextPercent(context.tokens, context.window)

  if (percent !== undefined) {
    rows.push({
      id: 'percent',
      label: 'Заполнено',
      value: `${percent}%`,
    })
  }

  return {
    rows,
    ...(context.estimated ? { note: 'значение оценено локально' } : {}),
  }
}
