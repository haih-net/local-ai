import { parse, stringify, TomlError, type TomlTable } from 'smol-toml'

import {
  agentConfigSchema,
  type AgentConfigCollectionSchema,
  type AgentConfigFieldSchema,
  type AgentConfigSchema,
} from './agentConfigSchema'

/** Скалярное значение настройки config.toml. */
export type AgentConfigScalar = string | number | boolean

/** Значение настройки config.toml: скаляр, массив или таблица. */
export type AgentConfigValue =
  | AgentConfigScalar
  | readonly AgentConfigValue[]
  | { readonly [key: string]: AgentConfigValue }

/** Разобранный документ config.toml в виде дерева значений. */
export type AgentConfigDocument = Readonly<Record<string, AgentConfigValue>>

/** Ошибка чтения, проверки или сериализации config.toml. */
export class AgentConfigError extends Error {
  readonly code = 'agent_config_invalid'
  readonly issues: readonly string[]

  /** Сохраняет список нарушений для показа пользователю. */
  constructor(issues: readonly string[]) {
    super(
      issues.length === 0
        ? 'Некорректная конфигурация агента'
        : issues.join('; '),
    )
    this.name = 'AgentConfigError'
    this.issues = issues
  }
}

/** Преобразует дерево TOML к обычным JSON-совместимым значениям. */
function normalizeTomlValue(value: unknown): AgentConfigValue {
  if (
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    typeof value === 'number'
  ) {
    return value
  }
  if (typeof value === 'bigint') {
    return Number(value)
  }
  if (value instanceof Date) {
    return value.toISOString()
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeTomlValue(item))
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>
    const normalized: Record<string, AgentConfigValue> = {}
    for (const [key, item] of Object.entries(record)) {
      normalized[key] = normalizeTomlValue(item)
    }
    return normalized
  }
  return String(value)
}

/** Собирает путь к значению в понятном для пользователя виде. */
function formatPath(path: readonly string[]): string {
  return path.join('.')
}

/** Проверяет, что значение является таблицей TOML. */
function isConfigTable(
  value: AgentConfigValue | undefined,
): value is { readonly [key: string]: AgentConfigValue } {
  return (
    value !== undefined &&
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  )
}

/** Возвращает значение по пути или undefined, если промежуточной таблицы нет. */
function readPath(
  document: AgentConfigDocument,
  path: readonly string[],
): AgentConfigValue | undefined {
  let current: AgentConfigValue | undefined = document
  for (const segment of path) {
    if (!isConfigTable(current)) {
      return undefined
    }
    current = current[segment]
  }
  return current
}

/** Проверяет одно поле схемы в документе и добавляет нарушения в список. */
function validateField(
  value: AgentConfigValue,
  field: AgentConfigFieldSchema,
  issues: string[],
  prefix: readonly string[] = [],
): void {
  const path = [...prefix, ...field.path]
  const name = formatPath(path)

  switch (field.type) {
    case 'text':
    case 'textarea':
    case 'provider':
    case 'model':
      if (typeof value !== 'string') {
        issues.push(`Поле "${name}" должно быть строкой`)
      }
      return
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        issues.push(`Поле "${name}" должно быть числом`)
      }
      return
    case 'boolean':
      if (typeof value !== 'boolean') {
        issues.push(`Поле "${name}" должно быть логическим значением`)
      }
      return
    case 'select': {
      const allowed = field.options?.map((option) => option.value) ?? []
      if (typeof value !== 'string' || !allowed.includes(value)) {
        issues.push(
          `Поле "${name}" должно быть одним из значений: ${allowed.join(', ')}`,
        )
      }
      return
    }
    case 'list': {
      if (
        !Array.isArray(value) ||
        value.some((item) => typeof item !== 'string')
      ) {
        issues.push(`Поле "${name}" должно быть списком строк`)
      }
      return
    }
  }
}

/** Проверяет поля группы, не запрещая неизвестные ключи документа. */
function validateFields(
  document: AgentConfigDocument,
  fields: readonly AgentConfigFieldSchema[],
  issues: string[],
  prefix: readonly string[] = [],
): void {
  for (const field of fields) {
    for (let index = 0; index < field.path.length - 1; index += 1) {
      const segmentPath = field.path.slice(0, index + 1)
      const container = readPath(document, [...prefix, ...segmentPath])
      if (container !== undefined && !isConfigTable(container)) {
        issues.push(
          `Раздел "${formatPath([...prefix, ...segmentPath])}" должен быть таблицей`,
        )
        break
      }
    }

    const value = readPath(document, [...prefix, ...field.path])
    if (value === undefined) {
      continue
    }
    validateField(value, field, issues, prefix)
  }
}

/** Проверяет записи коллекции: массив таблиц или словарь таблиц. */
function validateCollection(
  document: AgentConfigDocument,
  collection: AgentConfigCollectionSchema,
  issues: string[],
): void {
  const name = formatPath(collection.path)

  for (let index = 0; index < collection.path.length - 1; index += 1) {
    const segment = collection.path.slice(0, index + 1)
    const container = readPath(document, segment)
    if (container !== undefined && !isConfigTable(container)) {
      issues.push(`Раздел "${formatPath(segment)}" должен быть таблицей`)
      return
    }
  }

  const value = readPath(document, collection.path)
  if (value === undefined) {
    return
  }

  if (collection.kind === 'array') {
    if (!Array.isArray(value)) {
      issues.push(`Раздел "${name}" должен быть массивом таблиц`)
      return
    }
    value.forEach((entry, index) => {
      if (!isConfigTable(entry)) {
        issues.push(
          `Запись ${index + 1} раздела "${name}" должна быть таблицей`,
        )
        return
      }
      validateFields(entry, collection.fields, issues, [
        ...collection.path,
        String(index),
      ])
    })
    return
  }

  if (!isConfigTable(value) || Array.isArray(value)) {
    issues.push(`Раздел "${name}" должен быть словарём таблиц`)
    return
  }
  for (const [entryKey, entry] of Object.entries(value)) {
    if (!isConfigTable(entry)) {
      issues.push(
        `Запись "${formatPath([...collection.path, entryKey])}" должна быть таблицей`,
      )
      continue
    }
    validateFields(entry, collection.fields, issues, [
      ...collection.path,
      entryKey,
    ])
  }
}

/** Проверяет документ по схеме и возвращает его без изменения значений. */
export function validateAgentConfigDocument(
  value: unknown,
  schema: AgentConfigSchema = agentConfigSchema,
): AgentConfigDocument {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new AgentConfigError(['Корень config.toml должен быть таблицей'])
  }

  const document = value as AgentConfigDocument
  const issues: string[] = []

  for (const group of schema.groups) {
    validateFields(document, group.fields, issues)
  }
  for (const collection of schema.collections) {
    validateCollection(document, collection, issues)
  }

  if (issues.length > 0) {
    throw new AgentConfigError(issues)
  }

  return document
}

/** Разбирает текст config.toml и проверяет известные настройки. */
export function parseAgentConfigText(
  text: string,
  schema: AgentConfigSchema = agentConfigSchema,
): AgentConfigDocument {
  let parsed: unknown
  try {
    parsed = parse(text)
  } catch (error) {
    if (error instanceof TomlError) {
      throw new AgentConfigError([`Некорректный TOML: ${error.message}`])
    }
    throw error
  }

  const normalized = normalizeTomlValue(parsed)
  if (!isConfigTable(normalized)) {
    throw new AgentConfigError(['Корень config.toml должен быть таблицей'])
  }
  return validateAgentConfigDocument(normalized, schema)
}

/** Сериализует проверенный документ в текст config.toml без комментариев. */
export function serializeAgentConfig(
  document: AgentConfigDocument,
  schema: AgentConfigSchema = agentConfigSchema,
): string {
  const validated = validateAgentConfigDocument(document, schema)
  try {
    return stringify(JSON.parse(JSON.stringify(validated)) as TomlTable)
  } catch (error) {
    throw new AgentConfigError([
      `Не удалось сохранить config.toml: ${error instanceof Error ? error.message : String(error)}`,
    ])
  }
}

/** Возвращает копию документа с изменённым значением по пути. */
export function setAgentConfigValue(
  document: AgentConfigDocument,
  path: readonly string[],
  value: AgentConfigValue | undefined,
): AgentConfigDocument {
  if (path.length === 0) {
    return document
  }

  const root = structuredClone(document) as Record<string, AgentConfigValue>
  let current = root

  for (let index = 0; index < path.length - 1; index += 1) {
    const segment = path[index]
    if (segment === undefined) {
      return root
    }
    const next = current[segment]
    if (!isConfigTable(next)) {
      current[segment] = {}
    }
    current = current[segment] as Record<string, AgentConfigValue>
  }

  const leaf = path.at(-1)
  if (leaf === undefined) {
    return root
  }
  if (value === undefined) {
    delete current[leaf]
  } else {
    current[leaf] = value
  }
  return root
}
