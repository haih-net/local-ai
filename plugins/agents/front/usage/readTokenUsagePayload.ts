import type { AgentJsonValue } from '../api/contracts'
import { readJsonRecord } from '../api/payload'
import type {
  AgentContextView,
  AgentTokenUsageView,
  TokenUsagePayload,
} from './interfaces'

/** Проверяет, что значение — конечное неотрицательное число. */
const isNonNegativeNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

/** Читает обязательное конечное неотрицательное число из записи. */
const readRequiredNumber = (
  record: Readonly<Record<string, AgentJsonValue>>,
  key: string,
): number | undefined => {
  const value = record[key]

  return isNonNegativeNumber(value) ? value : undefined
}

/** Читает необязательное число; наличие битого значения делает запись невалидной. */
const readOptionalNumber = (
  record: Readonly<Record<string, AgentJsonValue>>,
  key: string,
):
  | { readonly isValid: true; readonly value: number | undefined }
  | { readonly isValid: false } => {
  const value = record[key]

  if (value === undefined) {
    return { isValid: true, value: undefined }
  }

  if (!isNonNegativeNumber(value)) {
    return { isValid: false }
  }

  return { isValid: true, value }
}

/** Разбирает расход токенов шага или хода из JSON-значения. */
const readTokenUsage = (
  value: AgentJsonValue | undefined,
): AgentTokenUsageView | undefined => {
  const record = readJsonRecord(value)

  if (record === undefined) {
    return undefined
  }

  const inputTokens = readRequiredNumber(record, 'inputTokens')
  const cachedInputTokens = readRequiredNumber(record, 'cachedInputTokens')
  const outputTokens = readRequiredNumber(record, 'outputTokens')
  const totalTokens = readRequiredNumber(record, 'totalTokens')
  const cacheWriteInputTokens = readOptionalNumber(
    record,
    'cacheWriteInputTokens',
  )

  const reasoningOutputTokens = readOptionalNumber(
    record,
    'reasoningOutputTokens',
  )

  if (
    inputTokens === undefined ||
    cachedInputTokens === undefined ||
    outputTokens === undefined ||
    totalTokens === undefined ||
    !cacheWriteInputTokens.isValid ||
    !reasoningOutputTokens.isValid
  ) {
    return undefined
  }

  return {
    inputTokens,
    cachedInputTokens,
    outputTokens,
    totalTokens,
    ...(cacheWriteInputTokens.value === undefined
      ? {}
      : { cacheWriteInputTokens: cacheWriteInputTokens.value }),
    ...(reasoningOutputTokens.value === undefined
      ? {}
      : { reasoningOutputTokens: reasoningOutputTokens.value }),
  }
}

/** Разбирает контекст последнего шага; окно допускается только положительным или null. */
const readContextUsage = (
  value: AgentJsonValue | undefined,
): AgentContextView | undefined => {
  const record = readJsonRecord(value)

  if (record === undefined) {
    return undefined
  }

  const tokens = readRequiredNumber(record, 'tokens')
  const window = record.window
  const estimated = record.estimated

  if (tokens === undefined || typeof estimated !== 'boolean') {
    return undefined
  }

  if (window === null) {
    return { tokens, window: null, estimated }
  }

  if (window === undefined || !isNonNegativeNumber(window) || window === 0) {
    return undefined
  }

  return { tokens, window, estimated }
}

/** Разбирает payload события `token.usage`; битые и неполные данные дают undefined. */
export const readTokenUsagePayload = (
  payload: AgentJsonValue | undefined,
): TokenUsagePayload | undefined => {
  const record = readJsonRecord(payload)

  if (record === undefined) {
    return undefined
  }

  const turn = readTokenUsage(record.turn)
  const context = readContextUsage(record.context)

  if (turn === undefined || context === undefined) {
    return undefined
  }

  if (record.step === undefined) {
    return { turn, context }
  }

  const step = readTokenUsage(record.step)

  if (step === undefined) {
    return undefined
  }

  return { turn, step, context }
}
