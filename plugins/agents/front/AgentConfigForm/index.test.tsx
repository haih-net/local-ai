import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type React from 'react'
import { useMemo, useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AgentConfigSchema } from '../api/contracts'
import { fetchProviderModels } from '../api/models'
import type { AgentConfigEditorValue } from '../AgentConfigEditor/interfaces'
import { AgentConfigForm } from '.'

vi.mock('../api/models', () => ({
  fetchProviderModels: vi.fn(),
}))

const mockedFetchProviderModels = vi.mocked(fetchProviderModels)

const schema: AgentConfigSchema = {
  groups: [
    {
      id: 'model',
      title: 'Модель и провайдер',
      description: 'Провайдер и модель',
      fields: [
        {
          path: ['model'],
          label: 'Модель',
          description: 'Модель из каталога',
          type: 'model',
        },
      ],
    },
    {
      id: 'general',
      title: 'Общие',
      description: 'Основные параметры',
      fields: [
        {
          path: ['web_search'],
          label: 'Веб-поиск',
          description: 'Поиск в интернете',
          type: 'select',
          options: [
            { value: 'live', label: 'Живой поиск' },
            { value: 'disabled', label: 'Отключён' },
          ],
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
          path: ['developer_instructions'],
          label: 'Инструкции разработчика',
          description: 'Дополнительные инструкции',
          type: 'textarea',
        },
      ],
    },
    {
      id: 'tools',
      title: 'Инструменты',
      description: 'Набор инструментов агента',
      fields: [
        {
          path: ['features', 'shell_tool'],
          label: 'Командная оболочка',
          description: 'Запуск команд',
          type: 'boolean',
          default: false,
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

interface HarnessProps {
  readonly initial?: AgentConfigEditorValue['config']
  readonly mode: 'compact' | 'full'
  readonly isModeSwitchable?: boolean
  readonly leadingFieldPaths?: readonly (readonly string[])[]
  readonly onChange?: (value: AgentConfigEditorValue) => void
  readonly onSubmit?: (value: AgentConfigEditorValue) => void
  readonly onCancel?: () => void
}

/** Переключает режим формы и сообщает об изменениях, не храня значение в состоянии. */
const Harness: React.FC<HarnessProps> = ({
  initial = {},
  mode: initialMode,
  isModeSwitchable = false,
  leadingFieldPaths,
  onChange,
  onSubmit,
  onCancel,
}) => {
  const value = useMemo<AgentConfigEditorValue>(
    () => ({ mode: 'form', config: initial, configText: '' }),
    [initial],
  )

  const [mode, setMode] = useState(initialMode)

  return (
    <AgentConfigForm
      leadingFieldPaths={leadingFieldPaths}
      mode={mode}
      onChange={onChange}
      onCancel={onCancel}
      onModeChange={isModeSwitchable ? setMode : undefined}
      onSubmit={onSubmit}
      schema={schema}
      value={value}
    />
  )
}

describe('AgentConfigForm', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockedFetchProviderModels.mockResolvedValue({
      models: [],
      error: undefined,
    })
  })

  it('в компактном режиме показывает только главные настройки', () => {
    render(<Harness mode="compact" />)

    expect(screen.getByText('Контекст и инструменты')).toBeInTheDocument()
    expect(screen.getByLabelText('Командная оболочка')).toBeInTheDocument()
    expect(
      screen.getByLabelText('Каталог скилов в контексте'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Модель и провайдер')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Веб-поиск')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Показать все настройки' }),
    ).not.toBeInTheDocument()
  })

  it('в полном режиме показывает все группы без «Расширенных настроек»', () => {
    render(<Harness mode="full" />)

    expect(screen.getByText('Модель и провайдер')).toBeInTheDocument()
    expect(screen.getByLabelText('Веб-поиск')).toBeInTheDocument()
    expect(screen.getByLabelText('Командная оболочка')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Расширенные настройки' }),
    ).not.toBeInTheDocument()
  })

  it('показывает ведущие поля над компактной формой', () => {
    render(
      <Harness
        leadingFieldPaths={[['instructions'], ['developer_instructions']]}
        mode="compact"
      />,
    )

    const instructions = screen.getByLabelText('Базовые инструкции')
    const developer = screen.getByLabelText('Инструкции разработчика')
    const compactTitle = screen.getByText('Контекст и инструменты')

    expect(
      instructions.compareDocumentPosition(developer) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      developer.compareDocumentPosition(compactTitle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('не повторяет ведущие поля в полной форме', () => {
    render(
      <Harness
        leadingFieldPaths={[['instructions'], ['developer_instructions']]}
        mode="full"
      />,
    )

    expect(screen.getAllByLabelText('Базовые инструкции')).toHaveLength(1)
    expect(screen.getAllByLabelText('Инструкции разработчика')).toHaveLength(1)
    expect(screen.getByLabelText('Веб-поиск')).toBeInTheDocument()
  })

  it('переключает режим кнопкой и сообщает выбранное значение поля', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness isModeSwitchable mode="compact" onChange={onChange} />)

    await user.click(
      screen.getByRole('button', { name: 'Показать все настройки' }),
    )

    expect(screen.getByLabelText('Веб-поиск')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Свернуть до главного' }),
    ).toBeInTheDocument()

    await user.click(screen.getByLabelText('Командная оболочка'))
    await waitFor(() => {
      expect(onChange.mock.calls.at(-1)?.[0]?.config).toEqual({
        features: { shell_tool: true },
      })
    })

    await user.click(
      screen.getByRole('button', { name: 'Свернуть до главного' }),
    )
    expect(screen.getByText('Контекст и инструменты')).toBeInTheDocument()
  })

  it('в режиме сырого TOML показывает редактор текста', async () => {
    render(
      <AgentConfigForm
        mode="compact"
        onChange={vi.fn()}
        schema={schema}
        value={{ mode: 'raw', config: {}, configText: 'model = "gpt-5"\n' }}
      />,
    )

    await waitFor(() => {
      expect(screen.getByLabelText('Сырой TOML')).toHaveValue(
        'model = "gpt-5"\n',
      )
    })
  })

  it('ввод в текстовое поле не отправляет форму и не пересоздаёт соседние поля', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Harness mode="full" onSubmit={onSubmit} />)

    const first = screen.getByLabelText('Базовые инструкции')
    const second = screen.getByLabelText('Инструкции разработчика')

    await user.type(first, 'Отвечай кратко')

    expect(first).toHaveValue('Отвечай кратко')
    expect(screen.getByLabelText('Базовые инструкции')).toBe(first)
    expect(screen.getByLabelText('Инструкции разработчика')).toBe(second)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('сохраняет документ один раз по кнопке «Сохранить»', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <Harness
        initial={{ instructions: 'Привет', unknown_key: 'keep-me' }}
        mode="full"
        onSubmit={onSubmit}
      />,
    )

    const field = screen.getByLabelText('Базовые инструкции')
    expect(field).toHaveValue('Привет')
    await user.type(field, '!')
    expect(onSubmit).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })
    expect(onSubmit).toHaveBeenCalledWith({
      mode: 'form',
      config: { instructions: 'Привет!', unknown_key: 'keep-me' },
      configText: '',
    })
  })

  it('не отправляет форму с повторяющимся идентификатором коллекции', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <Harness
        initial={{ model_providers: { polza: { name: 'Polza.ai' } } }}
        mode="full"
        onSubmit={onSubmit}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Добавить запись' }))
    const keyInputs = screen.getAllByLabelText('Идентификатор провайдера')
    expect(keyInputs).toHaveLength(2)
    fireEvent.change(keyInputs[1] as HTMLElement, {
      target: { value: 'polza' },
    })

    expect(
      await screen.findByText('Такой идентификатор уже есть'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('сбрасывает форму по кнопке «Отмена», если она остаётся смонтированной', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    render(
      <Harness
        initial={{ instructions: 'Привет' }}
        mode="full"
        onCancel={onCancel}
        onSubmit={vi.fn()}
      />,
    )

    const field = screen.getByLabelText('Базовые инструкции')
    await user.type(field, '!')
    expect(field).toHaveValue('Привет!')

    await user.click(screen.getByRole('button', { name: 'Отмена' }))
    expect(onCancel).toHaveBeenCalledTimes(1)

    await waitFor(() => {
      expect(screen.getByLabelText('Базовые инструкции')).toHaveValue('Привет')
    })
  })
})
