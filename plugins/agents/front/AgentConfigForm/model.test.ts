import { describe, expect, it } from 'vitest'

import type {
  AgentConfigFieldSchema,
  AgentConfigSchema,
} from '../api/contracts'
import {
  mergeConfigDocuments,
  pruneConfigDocument,
  quickFieldsOf,
  schemaDefaultsOf,
} from './model'

const shellField: AgentConfigFieldSchema = {
  path: ['features', 'shell_tool'],
  label: 'Командная оболочка',
  description: 'Запуск команд',
  type: 'boolean',
  default: false,
  quick: true,
}

const skillsField: AgentConfigFieldSchema = {
  path: ['skills', 'include_instructions'],
  label: 'Каталог скилов в контексте',
  description: 'Каталог скилов в запросе',
  type: 'boolean',
  default: true,
  quick: true,
}

const modelField: AgentConfigFieldSchema = {
  path: ['model'],
  label: 'Модель',
  description: 'Модель из каталога',
  type: 'model',
}

const schema: AgentConfigSchema = {
  groups: [
    {
      id: 'general',
      title: 'Общие',
      description: 'Основные параметры',
      fields: [modelField],
    },
    {
      id: 'tools',
      title: 'Инструменты',
      description: 'Набор инструментов агента',
      fields: [shellField, skillsField],
    },
  ],
  collections: [],
}

describe('AgentConfigForm модель', () => {
  it('выбирает из схемы только поля компактной формы', () => {
    expect(quickFieldsOf(schema)).toEqual([shellField, skillsField])
  })

  it('собирает значения по умолчанию из описаний полей', () => {
    expect(schemaDefaultsOf(quickFieldsOf(schema))).toEqual({
      features: { shell_tool: false },
      skills: { include_instructions: true },
    })
  })

  it('склеивает документы, сохраняя вложенные значения базового', () => {
    expect(
      mergeConfigDocuments(
        { features: { shell_tool: true, goals: false } },
        { features: { goals: true }, web_search: 'live' },
      ),
    ).toEqual({
      features: { shell_tool: true, goals: true },
      web_search: 'live',
    })
  })

  it('удаляет пустые вложенные таблицы после сброса значений', () => {
    expect(
      pruneConfigDocument({
        features: { shell_tool: true, goals: {} },
        skills: {},
      }),
    ).toEqual({ features: { shell_tool: true } })
  })
})
