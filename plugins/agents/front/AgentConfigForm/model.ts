import type {
  AgentConfigCollectionSchema,
  AgentConfigDocument,
  AgentConfigFieldSchema,
  AgentConfigSchema,
  AgentConfigValue,
} from '../api/contracts'
import {
  getConfigValue,
  isConfigTable,
  parseConfigText,
  setConfigValue,
} from '../AgentConfigEditor/model'
import type { AgentConfigEditorValue } from '../AgentConfigEditor/interfaces'
import type {
  AgentConfigFormCollectionEntry,
  AgentConfigFormFieldValue,
  AgentConfigFormValues,
} from './interfaces'

/** Возвращает поля схемы, которые показываются в компактной форме. */
export function quickFieldsOf(
  schema: AgentConfigSchema,
): readonly AgentConfigFieldSchema[] {
  return schema.groups.flatMap((group) =>
    group.fields.filter((field) => field.quick === true),
  )
}

/** Находит поля схемы по путям в порядке переданных путей. */
export function schemaFieldsByPaths(
  schema: AgentConfigSchema,
  paths: readonly (readonly string[])[],
): readonly AgentConfigFieldSchema[] {
  const fields = schema.groups.flatMap((group) => group.fields)
  const byKey = new Map(
    fields.map((field) => [configFieldKey(field.path), field] as const),
  )

  const result: AgentConfigFieldSchema[] = []
  for (const path of paths) {
    const field = byKey.get(configFieldKey(path))
    if (field !== undefined) {
      result.push(field)
    }
  }
  return result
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

/** Ключ значения поля в плоской карте полей формы. */
export function configFieldKey(path: readonly string[]): string {
  return path.join('/')
}

/** Имя поля схемы в react-hook-form. */
export function fieldFormName(path: readonly string[]): `fields.${string}` {
  return `fields.${configFieldKey(path)}`
}

/** Имя массива записей коллекции в react-hook-form. */
export function collectionFormName(
  collectionId: string,
): `collections.${string}` {
  return `collections.${collectionId}`
}

/** Имя ключа записи коллекции-словаря в react-hook-form. */
export function collectionKeyFormName(
  collectionId: string,
  index: number,
): `collections.${string}.${number}.key` {
  return `collections.${collectionId}.${index}.key`
}

/** Имя поля записи коллекции в react-hook-form. */
export function collectionFieldFormName(
  collectionId: string,
  index: number,
  path: readonly string[],
): `collections.${string}.${number}.values.${string}` {
  return `collections.${collectionId}.${index}.values.${configFieldKey(path)}`
}

/** Преобразует значение документа в значение поля формы. */
function fieldValueFromConfigValue(
  field: AgentConfigFieldSchema,
  value: AgentConfigValue | undefined,
): AgentConfigFormFieldValue {
  if (field.type === 'boolean') {
    return typeof value === 'boolean' ? value : undefined
  }
  if (field.type === 'number') {
    return typeof value === 'number' && Number.isFinite(value)
      ? String(value)
      : undefined
  }
  if (field.type === 'list') {
    if (!Array.isArray(value)) {
      return undefined
    }
    const items = value.filter(
      (item): item is string => typeof item === 'string',
    )

    return items.length === 0 ? undefined : items.join('\n')
  }
  return typeof value === 'string' ? value : undefined
}

/** Преобразует значение поля формы в значение документа config.toml. */
function configValueFromFieldValue(
  field: AgentConfigFieldSchema,
  value: AgentConfigFormFieldValue,
): AgentConfigValue | undefined {
  if (field.type === 'boolean') {
    return typeof value === 'boolean' ? value : undefined
  }
  if (field.type === 'number') {
    if (typeof value !== 'string' || value.trim().length === 0) {
      return undefined
    }
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  if (field.type === 'list') {
    if (typeof value !== 'string') {
      return undefined
    }
    const items = value
      .split('\n')
      .map((item) => item.trim())
      .filter((item) => item.length > 0)

    return items.length === 0 ? undefined : items
  }
  if (typeof value !== 'string' || value.length === 0) {
    return undefined
  }
  return value
}

/** Собирает значения полей записи коллекции из таблицы документа. */
function entryFromConfigValue(
  collection: AgentConfigCollectionSchema,
  key: string,
  table: AgentConfigDocument,
): AgentConfigFormCollectionEntry {
  const values: Record<string, AgentConfigFormFieldValue> = {}
  const coveredKeys = new Set<string>()
  const keyField =
    collection.key.kind === 'field' ? collection.key.field : undefined

  for (const field of collection.fields) {
    coveredKeys.add(field.path[0] ?? '')
    values[configFieldKey(field.path)] = fieldValueFromConfigValue(
      field,
      getConfigValue(table, field.path),
    )
  }
  if (keyField !== undefined) {
    coveredKeys.add(keyField)
    values[configFieldKey([keyField])] =
      typeof table[keyField] === 'string' ? table[keyField] : undefined
  }

  const extraEntries = Object.entries(table).filter(
    ([fieldKey]) => !coveredKeys.has(fieldKey),
  )

  const extra: Record<string, AgentConfigValue> =
    Object.fromEntries(extraEntries)

  return {
    key,
    values,
    ...(extraEntries.length === 0 ? {} : { extra }),
  }
}

/** Собирает записи коллекции из значения документа. */
function collectionEntriesFromConfigValue(
  collection: AgentConfigCollectionSchema,
  raw: AgentConfigValue | undefined,
): AgentConfigFormCollectionEntry[] {
  if (collection.kind === 'map') {
    if (!isConfigTable(raw)) {
      return []
    }
    return Object.entries(raw).map(([key, value]) =>
      entryFromConfigValue(collection, key, isConfigTable(value) ? value : {}),
    )
  }
  if (!Array.isArray(raw)) {
    return []
  }
  return raw.map((value) =>
    entryFromConfigValue(collection, '', isConfigTable(value) ? value : {}),
  )
}

/** Преобразует значение редактора в начальные значения формы. */
export function formValuesFromEditorValue(
  schema: AgentConfigSchema,
  value: AgentConfigEditorValue,
): AgentConfigFormValues {
  const fields: Record<string, AgentConfigFormFieldValue> = {}
  for (const group of schema.groups) {
    for (const field of group.fields) {
      fields[configFieldKey(field.path)] = fieldValueFromConfigValue(
        field,
        getConfigValue(value.config, field.path),
      )
    }
  }
  const collections: Record<string, AgentConfigFormCollectionEntry[]> = {}
  for (const collection of schema.collections) {
    collections[collection.id] = collectionEntriesFromConfigValue(
      collection,
      getConfigValue(value.config, collection.path),
    )
  }
  return {
    mode: value.mode,
    rawText: value.configText,
    fields,
    collections,
  }
}

/** Собирает документ записи коллекции из её значений формы. */
function entryDocumentFromFormValue(
  collection: AgentConfigCollectionSchema,
  entry: AgentConfigFormCollectionEntry,
): AgentConfigDocument {
  let result: AgentConfigDocument = structuredClone(
    entry.extra ?? {},
  ) as AgentConfigDocument

  const coveredKeys = new Set<string>()

  if (collection.key.kind === 'field') {
    const keyPath = [collection.key.field]
    coveredKeys.add(configFieldKey(keyPath))
    const keyValue = entry.values[configFieldKey(keyPath)]
    result = setConfigValue(
      result,
      keyPath,
      typeof keyValue === 'string' && keyValue.length > 0
        ? keyValue
        : undefined,
    )
  }
  for (const field of collection.fields) {
    coveredKeys.add(configFieldKey(field.path))
    const fieldValue = entry.values[configFieldKey(field.path)]
    result = setConfigValue(
      result,
      field.path,
      configValueFromFieldValue(field, fieldValue),
    )
  }
  for (const [key, value] of Object.entries(entry.values)) {
    if (coveredKeys.has(key) || value === undefined) {
      continue
    }
    result = setConfigValue(result, key.split('/'), value)
  }
  return result
}

/** Собирает значение коллекции из записей формы. */
function collectionValueFromFormEntries(
  collection: AgentConfigCollectionSchema,
  entries: readonly AgentConfigFormCollectionEntry[] | undefined,
): AgentConfigValue | undefined {
  if (entries === undefined || entries.length === 0) {
    return undefined
  }
  if (collection.kind === 'map') {
    const table: Record<string, AgentConfigValue> = {}
    for (const entry of entries) {
      const key = entry.key.trim()
      if (key.length === 0) {
        continue
      }
      table[key] = entryDocumentFromFormValue(collection, entry)
    }
    return Object.keys(table).length === 0 ? undefined : table
  }
  return entries.map((entry) => entryDocumentFromFormValue(collection, entry))
}

/** Преобразует значения формы в документ config.toml с сохранением чужих ключей. */
export function configDocumentFromFormValues(
  schema: AgentConfigSchema,
  values: AgentConfigFormValues,
  base: AgentConfigDocument = {},
): AgentConfigDocument {
  let document: AgentConfigDocument = structuredClone(base)

  for (const group of schema.groups) {
    for (const field of group.fields) {
      document = setConfigValue(
        document,
        field.path,
        configValueFromFieldValue(
          field,
          values.fields[configFieldKey(field.path)],
        ),
      )
    }
  }
  for (const collection of schema.collections) {
    document = setConfigValue(
      document,
      collection.path,
      collectionValueFromFormEntries(
        collection,
        values.collections[collection.id],
      ),
    )
  }
  return pruneConfigDocument(document)
}

/** Преобразует значения формы в значение редактора настроек. */
export function editorValueFromFormValues(
  schema: AgentConfigSchema,
  values: AgentConfigFormValues,
  base: AgentConfigDocument = {},
): AgentConfigEditorValue {
  if (values.mode === 'raw') {
    const parsed = parseConfigText(values.rawText)

    return {
      mode: 'raw',
      // Документ из полей нужен только как запасной вариант при ошибке разбора TOML.
      config:
        parsed.config ?? configDocumentFromFormValues(schema, values, base),
      configText: values.rawText,
    }
  }
  return {
    mode: 'form',
    config: configDocumentFromFormValues(schema, values, base),
    configText: values.rawText,
  }
}

/** Сравнивает два значения документа настроек по содержанию. */
export function configValuesEqual(
  left: AgentConfigValue | undefined,
  right: AgentConfigValue | undefined,
): boolean {
  if (Object.is(left, right)) {
    return true
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length &&
      left.every((item, index) => configValuesEqual(item, right[index]))
    )
  }
  if (isConfigTable(left) && isConfigTable(right)) {
    const leftKeys = Object.keys(left)
    const rightKeys = Object.keys(right)
    if (leftKeys.length !== rightKeys.length) {
      return false
    }
    return leftKeys.every(
      (key) =>
        Object.prototype.hasOwnProperty.call(right, key) &&
        configValuesEqual(left[key], right[key]),
    )
  }
  return false
}

/** Сравнивает два значения редактора настроек по содержанию. */
export function editorValuesEqual(
  left: AgentConfigEditorValue,
  right: AgentConfigEditorValue,
): boolean {
  return (
    left.mode === right.mode &&
    left.configText === right.configText &&
    configValuesEqual(left.config, right.config)
  )
}

/** Возвращает пустые значения полей записи новой коллекции. */
export function emptyCollectionEntryValues(
  collection: AgentConfigCollectionSchema,
): Record<string, AgentConfigFormFieldValue> {
  const values: Record<string, AgentConfigFormFieldValue> = {}
  if (collection.key.kind === 'field') {
    values[configFieldKey([collection.key.field])] = undefined
  }
  for (const field of collection.fields) {
    values[configFieldKey(field.path)] = undefined
  }
  return values
}
