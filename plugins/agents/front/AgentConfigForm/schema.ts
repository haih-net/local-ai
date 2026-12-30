import * as yup from 'yup'

import type {
  AgentConfigCollectionSchema,
  AgentConfigFieldSchema,
  AgentConfigSchema,
} from '../api/contracts'
import { parseConfigText } from '../AgentConfigEditor/model'
import type { AgentConfigFormValues } from './interfaces'
import { configFieldKey } from './model'

/** Проверяет значение одного поля схемы настроек. */
function fieldValidationSchema(field: AgentConfigFieldSchema): yup.AnySchema {
  if (field.type === 'boolean') {
    return yup.boolean().notRequired()
  }
  if (field.type === 'number') {
    return yup
      .string()
      .test(
        'number',
        'Введите число',
        (value) =>
          value === undefined ||
          value.trim().length === 0 ||
          Number.isFinite(Number(value)),
      )
  }
  if (field.type === 'select') {
    const allowed = (field.options ?? []).map((option) => option.value)
    return yup
      .string()
      .oneOf(['', ...allowed], 'Недопустимое значение')
      .notRequired()
  }
  return yup.string().notRequired()
}

/** Собирает схему проверки полей записи коллекции. */
function collectionValuesSchema(
  collection: AgentConfigCollectionSchema,
): yup.AnySchema {
  const shape: Record<string, yup.AnySchema> = {}
  if (collection.key.kind === 'field') {
    shape[configFieldKey([collection.key.field])] = yup.string().notRequired()
  }
  for (const field of collection.fields) {
    shape[configFieldKey(field.path)] = fieldValidationSchema(field)
  }
  return yup.object(shape)
}

/** Собирает схему проверки коллекции записей настроек. */
function collectionValidationSchema(
  collection: AgentConfigCollectionSchema,
): yup.AnySchema {
  const keySchema =
    collection.kind === 'map'
      ? yup
          .string()
          .required('Укажите идентификатор')
          .matches(
            /^[A-Za-z0-9_.-]+$/,
            'Только латиница, цифры, дефис, точка и подчёркивание',
          )
      : yup.string().notRequired()

  const entriesSchema = yup.array().of(
    yup.object({
      key: keySchema,
      values: collectionValuesSchema(collection),
    }),
  )

  if (collection.kind !== 'map') {
    return entriesSchema
  }
  return entriesSchema.test(
    'unique-keys',
    'Идентификаторы не должны повторяться',
    function uniqueKeys(entries) {
      if (entries === undefined) {
        return true
      }
      const seen = new Set<string>()
      for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index]
        const key = typeof entry?.key === 'string' ? entry.key.trim() : ''
        if (key.length === 0) {
          continue
        }
        if (seen.has(key)) {
          return this.createError({
            path: `${this.path}.${String(index)}.key`,
            message: 'Такой идентификатор уже есть',
          })
        }
        seen.add(key)
      }
      return true
    },
  )
}

/** Строит yup-схему формы настроек по схеме полей агента. */
export function buildAgentConfigFormSchema(
  schema: AgentConfigSchema,
): yup.ObjectSchema<AgentConfigFormValues> {
  const fieldsShape: Record<string, yup.AnySchema> = {}
  for (const group of schema.groups) {
    for (const field of group.fields) {
      fieldsShape[configFieldKey(field.path)] = fieldValidationSchema(field)
    }
  }
  const collectionsShape: Record<string, yup.AnySchema> = {}
  for (const collection of schema.collections) {
    collectionsShape[collection.id] = collectionValidationSchema(collection)
  }

  return yup.object({
    mode: yup.string().oneOf(['form', 'raw']).required(),
    rawText: yup.string().test('toml', function validateToml(value) {
      if (this.parent?.mode !== 'raw') {
        return true
      }
      const parsed = parseConfigText(value ?? '')
      if (parsed.config === undefined) {
        return this.createError({
          message: parsed.error ?? 'Некорректный TOML',
        })
      }
      return true
    }),
    fields: yup.object(fieldsShape),
    collections: yup.object(collectionsShape),
  }) as yup.ObjectSchema<AgentConfigFormValues>
}
