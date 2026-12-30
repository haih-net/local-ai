import * as yup from 'yup'
import { describe, expect, it } from 'vitest'

import type { AgentConfigSchema } from '../api/contracts'
import type { AgentConfigFormValues } from './interfaces'
import { buildAgentConfigFormSchema } from './schema'

const schemaConfig: AgentConfigSchema = {
  groups: [
    {
      id: 'general',
      title: 'Общие',
      description: 'Основные параметры',
      fields: [
        {
          path: ['parallel_tasks'],
          label: 'Параллельные задачи',
          description: 'Число одновременно выполняемых задач',
          type: 'number',
        },
      ],
    },
  ],
  collections: [
    {
      id: 'model_providers',
      title: 'Провайдеры моделей',
      description: 'Подключения API моделей',
      kind: 'map',
      path: ['model_providers'],
      key: {
        kind: 'entry',
        label: 'Идентификатор провайдера',
        placeholder: 'polza',
      },
      fields: [
        {
          path: ['name'],
          label: 'Название',
          description: 'Отображаемое имя',
          type: 'text',
        },
      ],
    },
  ],
}

const validationSchema = buildAgentConfigFormSchema(schemaConfig)

/** Создаёт значения формы с заданными полями, текстом и коллекцией. */
function formValues(
  overrides: Partial<AgentConfigFormValues> = {},
): AgentConfigFormValues {
  return {
    mode: 'form',
    rawText: '',
    fields: { parallel_tasks: undefined },
    collections: { model_providers: [] },
    ...overrides,
  }
}

/** Возвращает список ошибок проверки yup. */
function validationErrors(
  values: AgentConfigFormValues,
): readonly { readonly path?: string; readonly message: string }[] {
  try {
    validationSchema.validateSync(values, { abortEarly: false })
    return []
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return error.inner.map((item) => ({
        ...(item.path === undefined ? {} : { path: item.path }),
        message: item.message,
      }))
    }
    throw error
  }
}

describe('AgentConfigForm yup-схема', () => {
  it('проверяет числовое поле и пустое значение считает допустимым', () => {
    expect(
      validationErrors(formValues({ fields: { parallel_tasks: 'abc' } })),
    ).toContainEqual({
      path: 'fields.parallel_tasks',
      message: 'Введите число',
    })
    expect(
      validationErrors(formValues({ fields: { parallel_tasks: '4' } })),
    ).toEqual([])
    expect(
      validationErrors(formValues({ fields: { parallel_tasks: undefined } })),
    ).toEqual([])
  })

  it('проверяет идентификатор и уникальность ключей коллекции-словаря', () => {
    const errors = validationErrors(
      formValues({
        collections: {
          model_providers: [
            { key: 'polza', values: { name: 'Polza.ai' } },
            { key: 'polza', values: { name: 'Другой Polza' } },
          ],
        },
      }),
    )

    expect(errors).toContainEqual(
      expect.objectContaining({ message: 'Такой идентификатор уже есть' }),
    )
    expect(
      validationErrors(
        formValues({
          collections: {
            model_providers: [{ key: 'плохой ключ', values: { name: 'Имя' } }],
          },
        }),
      ),
    ).toContainEqual(
      expect.objectContaining({
        message: 'Только латиница, цифры, дефис, точка и подчёркивание',
      }),
    )
  })

  it('разбирает сырой TOML только в режиме TOML', () => {
    expect(
      validationErrors(formValues({ mode: 'form', rawText: 'model = [' })),
    ).toEqual([])
    expect(
      validationErrors(formValues({ mode: 'raw', rawText: 'model = [' })),
    ).toContainEqual(
      expect.objectContaining({
        message: expect.stringContaining('Некорректный TOML'),
      }),
    )
    expect(
      validationErrors(
        formValues({ mode: 'raw', rawText: 'model = "gpt-5"\n' }),
      ),
    ).toEqual([])
  })
})
