import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type React from 'react'
import { useCallback, useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  AgentConfigDocument,
  AgentConfigSchema,
  AgentConfiguration,
} from '../api/contracts'
import {
  fetchAgentConfig,
  fetchAgentConfigDraft,
  fetchAgentConfigSchema,
} from '../api/agentConfigs'
import { AgentQuickSettings } from '.'

vi.mock('../api/agentConfigs', () => ({
  fetchAgentConfig: vi.fn(),
  fetchAgentConfigDraft: vi.fn(),
  fetchAgentConfigSchema: vi.fn(),
}))

const mockedFetchConfig = vi.mocked(fetchAgentConfig)
const mockedFetchDraft = vi.mocked(fetchAgentConfigDraft)
const mockedFetchSchema = vi.mocked(fetchAgentConfigSchema)

const schema: AgentConfigSchema = {
  groups: [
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
        {
          path: ['features', 'view_image'],
          label: 'Просмотр изображений',
          description: 'Просмотр локальных изображений',
          type: 'boolean',
        },
      ],
    },
  ],
  collections: [],
}

const configuration: AgentConfiguration = {
  id: 'config-main',
  name: 'Основная конфигурация',
  folder: '.codex',
  configText: '',
  config: {},
  issues: [],
  filePath: '/tmp/config.toml',
  createdAt: '2026-12-29T10:00:00.000Z',
  updatedAt: '2026-12-29T10:00:00.000Z',
}

/** Держит состояние настроек, как это делает форма создания или карточки агента. */
const Harness: React.FC<{
  readonly initial?: AgentConfigDocument
  readonly onChange: (settings: AgentConfigDocument) => void
  readonly onSubmit?: (settings: AgentConfigDocument) => void
  readonly onCancel?: () => void
  readonly configId?: string
  readonly isModeSwitchable?: boolean
}> = ({
  initial = {},
  onChange,
  onSubmit,
  onCancel,
  configId,
  isModeSwitchable = false,
}) => {
  const [settings, setSettings] = useState<AgentConfigDocument>(initial)
  const handleChange = useCallback(
    (next: AgentConfigDocument): void => {
      setSettings(next)
      onChange(next)
    },
    [onChange],
  )

  return (
    <AgentQuickSettings
      configId={configId}
      isModeSwitchable={isModeSwitchable}
      onChange={handleChange}
      onCancel={onCancel}
      onSubmit={onSubmit}
      settings={settings}
    />
  )
}

describe('AgentQuickSettings', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockedFetchSchema.mockResolvedValue(schema)
    mockedFetchDraft.mockResolvedValue({
      exists: true,
      configText: '',
      config: configuration.config,
      issues: [],
    })
    mockedFetchConfig.mockResolvedValue(configuration)
  })

  it('показывает только главные настройки в состоянии по умолчанию', async () => {
    render(<Harness onChange={vi.fn()} />)

    expect(await screen.findByLabelText('Командная оболочка')).not.toBeChecked()
    expect(screen.getByLabelText('Каталог скилов в контексте')).toBeChecked()
    expect(screen.getByText('По умолчанию: выключено')).toBeInTheDocument()
    expect(screen.getByText('По умолчанию: включено')).toBeInTheDocument()
    expect(screen.queryByLabelText('Веб-поиск')).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText('Просмотр изображений'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Показать все настройки' }),
    ).not.toBeInTheDocument()
  })

  it('по клику проходит круг: выбрано, изменено, снова по умолчанию', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    const shell = await screen.findByLabelText('Командная оболочка')

    await user.click(shell)
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith({
        features: { shell_tool: true },
      })
    })
    expect(shell).toBeChecked()

    await user.click(shell)
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith({
        features: { shell_tool: false },
      })
    })
    expect(shell).not.toBeChecked()

    await user.click(shell)
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith({})
    })
    expect(shell).not.toBeChecked()
  })

  it('раскрывает полную форму и возвращает компактный вид', async () => {
    const user = userEvent.setup()
    render(<Harness isModeSwitchable onChange={vi.fn()} />)

    await screen.findByLabelText('Командная оболочка')
    await user.click(
      screen.getByRole('button', { name: 'Показать все настройки' }),
    )

    expect(screen.getByLabelText('Веб-поиск')).toBeInTheDocument()
    expect(screen.getByLabelText('Просмотр изображений')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Свернуть до главного' }),
    )

    expect(screen.queryByLabelText('Веб-поиск')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Командная оболочка')).toBeInTheDocument()
  })

  it('берёт значения по умолчанию из конфигурации агента по идентификатору', async () => {
    mockedFetchConfig.mockResolvedValue({
      ...configuration,
      config: { features: { shell_tool: true } },
    })

    render(<Harness configId="config-main" onChange={vi.fn()} />)

    expect(await screen.findByLabelText('Командная оболочка')).toBeChecked()
    expect(mockedFetchConfig).toHaveBeenCalledWith('config-main')
  })

  it('показывает ошибку загрузки и повторяет запрос по кнопке', async () => {
    const user = userEvent.setup()
    mockedFetchSchema.mockRejectedValueOnce(new Error('Сервер недоступен'))

    render(<Harness onChange={vi.fn()} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Сервер недоступен',
    )

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    await waitFor(() => {
      expect(screen.getByLabelText('Каталог скилов в контексте')).toBeChecked()
    })
  })

  it('не отправляет настройки при изменении и сохраняет по кнопке «Сохранить»', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const onSubmit = vi.fn()
    render(
      <AgentQuickSettings
        onChange={onChange}
        onSubmit={onSubmit}
        settings={{}}
      />,
    )

    const shell = await screen.findByLabelText('Командная оболочка')
    await user.click(shell)

    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith({
        features: { shell_tool: true },
      })
    })
    expect(onSubmit).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        features: { shell_tool: true },
      })
    })
  })

  it('сбрасывает изменения по кнопке «Отмена» и сообщает об отмене', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const onCancel = vi.fn()
    render(
      <AgentQuickSettings
        onChange={onChange}
        onCancel={onCancel}
        onSubmit={vi.fn()}
        settings={{}}
      />,
    )

    const shell = await screen.findByLabelText('Командная оболочка')
    expect(shell).not.toBeChecked()
    await user.click(shell)
    expect(shell).toBeChecked()

    await user.click(screen.getByRole('button', { name: 'Отмена' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    await waitFor(() => {
      expect(screen.getByLabelText('Командная оболочка')).not.toBeChecked()
    })
  })
})
