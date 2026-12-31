import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'
import { useCallback, useState } from 'react'

import type { AgentConfigSchema } from '../api/contracts'
import type { AgentConfigEditorValue } from '../AgentConfigEditor/interfaces'
import type { AgentConfigFormMode } from './interfaces'
import { AgentConfigForm } from '.'

const schema: AgentConfigSchema = {
  groups: [
    {
      id: 'model',
      title: 'Модель и провайдер',
      description: 'Провайдер и модель из каталога',
      fields: [
        {
          path: ['model_provider'],
          label: 'Провайдер',
          description: 'Ключ раздела model_providers',
          type: 'provider',
        },
        {
          path: ['model'],
          label: 'Модель',
          description: 'Модель из списка выбранного провайдера',
          type: 'model',
        },
      ],
    },
    {
      id: 'general',
      title: 'Общие',
      description: 'Рассуждения и объём инструкций',
      fields: [
        {
          path: ['model_reasoning_effort'],
          label: 'Глубина рассуждений',
          description: 'Объём reasoning-токенов',
          type: 'select',
          options: [
            { value: 'low', label: 'Низкая' },
            { value: 'medium', label: 'Средняя' },
            { value: 'high', label: 'Высокая' },
          ],
        },
        {
          path: ['parallel_tasks'],
          label: 'Параллельные задачи',
          description: 'Число одновременно выполняемых задач',
          type: 'number',
        },
      ],
    },
    {
      id: 'instructions',
      title: 'Инструкции',
      description: 'Тексты инструкций агента',
      fields: [
        {
          path: ['instructions'],
          label: 'Базовые инструкции',
          description: 'Основные инструкции модели',
          type: 'textarea',
        },
        {
          path: ['features', 'shell_tool'],
          label: 'Командная оболочка',
          description: 'Запуск команд',
          type: 'boolean',
          default: true,
          quick: true,
        },
        {
          path: ['skills', 'include_instructions'],
          label: 'Каталог скилов в контексте',
          description: 'Каталог скилов в запросе',
          type: 'boolean',
          default: true,
          quick: true,
        },
      ],
    },
  ],
  collections: [
    {
      id: 'model_providers',
      title: 'Провайдеры моделей',
      description: 'Подключения API моделей из раздела model_providers',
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
          description: 'Отображаемое имя подключения',
          type: 'text',
        },
        {
          path: ['base_url'],
          label: 'Базовый URL API',
          description: 'Адрес API провайдера',
          type: 'text',
        },
      ],
    },
  ],
}

/** Ничего не делает: заглушка колбэка изменения значения в story. */
const handleChange = (): void => undefined

/** Ничего не делает: заглушка колбэка отмены в story. */
const handleCancel = (): void => undefined

const compactValue: AgentConfigEditorValue = {
  mode: 'form',
  config: {
    model: 'gpt-5',
    model_provider: 'polza',
    features: { shell_tool: false },
  },
  configText: '',
}

const fullValue: AgentConfigEditorValue = {
  mode: 'form',
  config: {
    model: 'gpt-5',
    model_provider: 'polza',
    instructions: 'Отвечай кратко и по существу',
    features: { shell_tool: true },
    model_providers: {
      polza: { name: 'Polza.ai', base_url: 'https://polza.ai/api/v1/' },
    },
  },
  configText: '',
}

const defaults = {
  model_provider: 'polza',
  features: { shell_tool: true },
  skills: { include_instructions: true },
}

const meta = {
  title: 'Агенты/Форма настроек агента',
  component: AgentConfigForm,
  args: {
    schema,
    value: compactValue,
    defaults,
    mode: 'compact',
    onChange: handleChange,
    onSubmit: handleChange,
    onCancel: handleCancel,
  },
} satisfies Meta<typeof AgentConfigForm>

/** Обёртка интерактивного сценария: переключение режима и сохранение по кнопке. */
const AgentConfigFormPlayground: React.FC = () => {
  const [mode, setMode] = useState<AgentConfigFormMode>('compact')
  const [saved, setSaved] = useState<string>()

  /** Запоминает сохранённый документ для наглядности сценария. */
  const handleSubmit = useCallback((next: AgentConfigEditorValue): void => {
    setSaved(JSON.stringify(next.config))
  }, [])

  return (
    <>
      <AgentConfigForm
        defaults={defaults}
        mode={mode}
        onChange={handleChange}
        onCancel={handleCancel}
        onModeChange={setMode}
        onSubmit={handleSubmit}
        schema={schema}
        value={fullValue}
      />
      {saved === undefined ? null : <p role="status">Сохранено: {saved}</p>}
    </>
  )
}

/** Компактный режим: только главные настройки «Контекст и инструменты». */
export const КомпактнаяФорма: StoryObj<typeof meta> = {}

/** Полный режим: все группы полей, коллекции и кнопка «Сохранить» внизу. */
export const ПолнаяФорма: StoryObj<typeof meta> = {
  args: {
    mode: 'full',
    value: fullValue,
  },
}

/** Форма с наследуемыми значениями по умолчанию и подписью «По умолчанию». */
export const СНаследуемымиЗначениями: StoryObj<typeof meta> = {
  args: {
    value: { mode: 'form', config: {}, configText: '' },
    defaults,
    defaultsLabel: 'По умолчанию',
  },
}

/** Режим сырого TOML: текст config.toml с ошибкой разбора. */
export const ОшибкаСырогоТOML: StoryObj<typeof meta> = {
  args: {
    value: { mode: 'raw', config: {}, configText: 'model = [' },
  },
}

/** Форма недоступна для редактирования, кнопка сохранения заблокирована. */
export const НедоступнаДляРедактирования: StoryObj<typeof meta> = {
  args: {
    mode: 'full',
    value: fullValue,
    disabled: true,
  },
}

/** Поля личных инструкций вынесены над компактной формой и не повторяются в полной. */
export const ЛичныеИнструкцииНадФормой: StoryObj<typeof meta> = {
  args: {
    leadingFieldPaths: [['instructions']],
    mode: 'compact',
    value: fullValue,
  },
}

/** Сценарий: переключение режима, сохранение и отмена со сбросом формы. */
export const СценарийСохранения: StoryObj<typeof meta> = {
  render: () => <AgentConfigFormPlayground />,
}

export default meta
