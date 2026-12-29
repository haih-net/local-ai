import type {
  AgentConfigDocument,
  AgentConfigFieldSchema,
  AgentConfigSchema,
  AgentConfigValue,
} from '../api/contracts'
import { isConfigTable, setConfigValue } from '../AgentConfigEditor/model'

/** Возвращает поля схемы, которые показываются в компактной форме. */
export function quickFieldsOf(
  schema: AgentConfigSchema,
): readonly AgentConfigFieldSchema[] {
  return schema.groups.flatMap((group) =>
    group.fields.filter((field) => field.quick === true),
  )
}

/** Собирает значения по умолчанию для полей схемы. */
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
export function pruneConfigDocument(
  document: AgentConfigDocument,
): AgentConfigDocument {
  const result: Record<string, AgentConfigValue> = {}
  for (const [key, value] of Object.entries(document)) {
    if (isConfigTable(value)) {
      const nested = pruneConfigDocument(value)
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
