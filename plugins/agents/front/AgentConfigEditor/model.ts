import { parse, stringify, TomlError } from 'smol-toml'

import type { AgentConfigDocument, AgentConfigValue } from '../api/contracts'

/** Проверяет, что значение является таблицей TOML. */
export function isConfigTable(
  value: AgentConfigValue | undefined,
): value is { readonly [key: string]: AgentConfigValue } {
  return (
    value !== undefined &&
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  )
}

/** Возвращает значение документа по пути. */
export function getConfigValue(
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

/** Возвращает копию документа с изменённым значением по пути. */
export function setConfigValue(
  document: AgentConfigDocument,
  path: readonly string[],
  value: AgentConfigValue | undefined,
): AgentConfigDocument {
  if (path.length === 0) {
    return document
  }

  const root = structuredClone(document) as Record<string, AgentConfigValue>
  let current = root

  for (let position = 0; position < path.length - 1; position += 1) {
    const segment = path[position]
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

/** Преобразует дерево smol-toml к обычным JSON-совместимым значениям. */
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

/** Разбирает сырой TOML в документ формы и сообщает об ошибке синтаксиса. */
export function parseConfigText(text: string): {
  readonly config?: AgentConfigDocument
  readonly error?: string
} {
  try {
    const parsed = normalizeTomlValue(parse(text))
    if (!isConfigTable(parsed)) {
      return { error: 'Корень config.toml должен быть таблицей' }
    }
    return { config: parsed }
  } catch (error) {
    if (error instanceof TomlError) {
      return { error: `Некорректный TOML: ${error.message}` }
    }
    return {
      error:
        error instanceof Error ? error.message : 'Не удалось разобрать TOML',
    }
  }
}

/** Сериализует документ формы в TOML для режима сырого текста. */
export function serializeConfigDocument(document: AgentConfigDocument): {
  readonly text?: string
  readonly error?: string
} {
  try {
    const plain: unknown = JSON.parse(JSON.stringify(document))
    return { text: stringify(plain as Record<string, never>) }
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : 'Не удалось сериализовать конфигурацию',
    }
  }
}

/** Возвращает уникальный ключ элемента массива записей для React. */
export function collectionEntryKey(
  entry: AgentConfigValue,
  position: number,
  keyField?: string,
): string {
  if (keyField !== undefined && isConfigTable(entry)) {
    const value = entry[keyField]
    if (typeof value === 'string' && value.length > 0) {
      return `${value}:${String(position)}`
    }
  }
  return `entry:${String(position)}`
}
