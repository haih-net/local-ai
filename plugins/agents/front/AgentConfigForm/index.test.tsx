import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type React from 'react'
import { useCallback, useState } from 'react'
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
  collections: [],
}

interface HarnessProps {
  readonly initial?: AgentConfigEditorValue['config']
  readonly mode: 'compact' | 'full'
  readonly isModeSwitchable?: boolean
  readonly onChange?: (value: AgentConfigEditorValue) => void
}

/** Управляет значением формы и переключением её режима, как внешняя форма. */
const Harness: React.FC<HarnessProps> = ({
  initial = {},
  mode: initialMode,
  isModeSwitchable = false,
  onChange,
}) => {
  const [value, setValue] = useState<AgentConfigEditorValue>({
    mode: 'form',
    config: initial,
    configText: '',
  })

  const [mode, setMode] = useState(initialMode)

  /** Обновляет значение формы и сообщает о нём тесту. */
  const handleChange = useCallback(
    (next: AgentConfigEditorValue): void => {
      setValue(next)
      onChange?.(next)
    },
    [onChange],
  )

  return (
    <AgentConfigForm
      mode={mode}
      onChange={handleChange}
      onModeChange={isModeSwitchable ? setMode : undefined}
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
    expect(onChange.mock.calls.at(-1)?.[0]?.config).toEqual({
      features: { shell_tool: true },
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
})
