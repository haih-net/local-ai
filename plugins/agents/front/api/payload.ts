import type { AgentJsonValue } from './contracts'

/** Проверяет, что JSON-значение является объектом-записью, а не массивом. */
const isJsonRecord = (
  value: AgentJsonValue | undefined,
): value is { readonly [key: string]: AgentJsonValue } =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value as unknown)

/** Приводит JSON-значение к записи для безопасного чтения полей. */
export const readJsonRecord = (
  value: AgentJsonValue | undefined,
): Readonly<Record<string, AgentJsonValue>> | undefined =>
  isJsonRecord(value) ? value : undefined

/** Читает поле JSON-объекта без приведения его типа. */
export const readJsonField = (
  value: AgentJsonValue | undefined,
  key: string,
): AgentJsonValue | undefined => readJsonRecord(value)?.[key]

/** Читает строковое поле JSON-объекта. */
export const readJsonString = (
  value: AgentJsonValue | undefined,
  key: string,
): string | undefined => {
  const field = readJsonField(value, key)

  return typeof field === 'string' ? field : undefined
}

/** Читает булево поле JSON-объекта. */
export const readJsonBoolean = (
  value: AgentJsonValue | undefined,
  key: string,
): boolean | undefined => {
  const field = readJsonField(value, key)

  return typeof field === 'boolean' ? field : undefined
}

/** Преобразует JSON-значение в читаемый текст для подробностей события. */
export const formatJsonValue = (value: AgentJsonValue | undefined): string => {
  if (value === undefined) {
    return ''
  }

  if (typeof value === 'string') {
    return value
  }

  try {
    return JSON.stringify(value, null, 2) ?? ''
  } catch {
    return ''
  }
}
