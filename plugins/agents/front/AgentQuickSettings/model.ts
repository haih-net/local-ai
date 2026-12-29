import type {
  AgentConfigDocument,
  AgentConfigFieldSchema,
  AgentConfigSchema,
  AgentConfigValue,
} from '../api/contracts'
import {
  getConfigValue,
  isConfigTable,
  setConfigValue,
} from '../AgentConfigEditor/model'

/** Возвращает поля схемы, которые показываются в простой форме. */
export function quickFieldsOf(
  schema: AgentConfigSchema,
): readonly AgentConfigFieldSchema[] {
  return schema.groups.flatMap((group) =>
    group.fields.filter((field) => field.quick === true),
  )
}

/** Собирает значения полей, которые действуют, пока ключ не выбран явно. */
export function schemaDefaultsOf(
  fields: readonly AgentConfigFieldSchema[],
): AgentConfigDocument {
  let result: AgentConfigDocument = {}
  for (const field of fields) {
    if (field.default === undefined) {
      continue
    }
    result = setConfigValue(result, field.path, field.default)
  }
  return result
}

/** Удаляет пустые вложенные таблицы, оставшиеся после сброса значений. */
function pruneEmptyTables(document: AgentConfigDocument): AgentConfigDocument {
  const result: Record<string, AgentConfigValue> = {}
  for (const [key, value] of Object.entries(document)) {
    if (isConfigTable(value)) {
      const nested = pruneEmptyTables(value)
      if (Object.keys(nested).length === 0) {
        continue
      }
      result[key] = nested
      continue
    }
    result[key] = value
  }
  return result
}

/** Склеивает документы: значения переопределения важнее базовых. */
export function mergeConfigDocuments(
  base: AgentConfigDocument,
  override: AgentConfigDocument,
): AgentConfigDocument {
  const result = structuredClone(base) as Record<string, AgentConfigValue>
  for (const [key, value] of Object.entries(override)) {
    const current = result[key]
    if (isConfigTable(value) && isConfigTable(current)) {
      result[key] = mergeConfigDocuments(current, value)
      continue
    }
    result[key] = structuredClone(value) as AgentConfigValue
  }
  return result
}

/**
 * Собирает индивидуальные настройки агента по документу простой формы:
 * выбранные явно значения сохраняются, сброшенные — удаляются.
 */
export function quickSettingsFromDocument(
  fields: readonly AgentConfigFieldSchema[],
  document: AgentConfigDocument,
  current: AgentConfigDocument,
): AgentConfigDocument {
  let result = structuredClone(current) as AgentConfigDocument
  for (const field of fields) {
    result = setConfigValue(
      result,
      field.path,
      getConfigValue(document, field.path),
    )
  }
  return pruneEmptyTables(result)
}
