import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createAgent, updateAgent } from '../api/agents'
import {
  createAgentConfig,
  fetchAgentConfigDraft,
  fetchAgentConfigSchema,
  fetchAgentConfigs,
  fetchAgentSettingsSchema,
} from '../api/agentConfigs'
import { fetchProviderModels } from '../api/models'
import type {
  AgentConfigSchema,
  AgentConfiguration,
  AgentSummary,
} from '../api/contracts'
import { AgentForm } from '.'

vi.mock('../api/agents', () => ({
  createAgent: vi.fn(),
  updateAgent: vi.fn(),
}))

vi.mock('../api/agentConfigs', () => ({
  fetchAgentConfigs: vi.fn(),
  fetchAgentConfigSchema: vi.fn(),
  fetchAgentSettingsSchema: vi.fn(),
  fetchAgentConfigDraft: vi.fn(),
  createAgentConfig: vi.fn(),
}))

vi.mock('../api/models', () => ({
  fetchProviderModels: vi.fn(),
}))

const mockedCreateAgent = vi.mocked(createAgent)
const mockedUpdateAgent = vi.mocked(updateAgent)
const mockedFetchConfigs = vi.mocked(fetchAgentConfigs)
const mockedFetchSchema = vi.mocked(fetchAgentConfigSchema)
const mockedFetchSettingsSchema = vi.mocked(fetchAgentSettingsSchema)
const mockedFetchDraft = vi.mocked(fetchAgentConfigDraft)
const mockedCreateConfig = vi.mocked(createAgentConfig)
const mockedFetchModels = vi.mocked(fetchProviderModels)

const mainConfig: AgentConfiguration = {
  id: 'config-main',
  name: 'Основная конфигурация',
  folder: '.codex',
  configText: 'model = "gpt-5"\nmodel_provider = "polza"\n',
  config: {
    model: 'gpt-5',
    model_provider: 'polza',
    skills: { include_instructions: true },
  },
  issues: [],
  filePath: '/project/.codex/config.toml',
  createdAt: '2026-12-26T10:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
}

const newConfig: AgentConfiguration = {
  ...mainConfig,
  id: 'config-new',
  name: 'Рабочая',
  folder: null,
  filePath: '/project/storage/configs/config-new/config.toml',
}

const agent: AgentSummary = {
  id: 'agent-local',
  name: 'Локальный агент',
  configId: mainConfig.id,
  configName: mainConfig.name,
  settings: {},
  createdAt: '2026-12-26T10:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
}

const schema: AgentConfigSchema = {
  groups: [
    {
      id: 'model',
      title: 'Модель и провайдер',
      description: 'Провайдер и модель',
      fields: [
        {
          path: ['model_provider'],
          label: 'Провайдер',
          description: 'Провайдер из конфигурации',
          type: 'provider',
        },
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
      description: 'Инструкции агента',
      fields: [
        {
          path: ['instructions'],
          label: 'Базовые инструкции',
          description: 'Базовые инструкции модели',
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
  collections: [],
}

describe('AgentForm', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockedFetchConfigs.mockResolvedValue([mainConfig])
    mockedFetchSchema.mockResolvedValue(schema)
    mockedFetchSettingsSchema.mockResolvedValue(schema)
    mockedFetchDraft.mockResolvedValue({
      exists: false,
      configText: mainConfig.configText,
      config: mainConfig.config,
      issues: [],
    })
    mockedFetchModels.mockResolvedValue({ models: [], error: undefined })
    mockedCreateAgent.mockResolvedValue(agent)
    mockedUpdateAgent.mockResolvedValue(agent)
    mockedCreateConfig.mockResolvedValue(newConfig)
  })

  it('показывает имя, личные инструкции под ним и главные настройки', async () => {
    render(<AgentForm mode="create" onCancel={vi.fn()} onSaved={vi.fn()} />)

    const name = await screen.findByLabelText('Имя агента')
    const instructions = screen.getByLabelText('Базовые инструкции')
    const developer = screen.getByLabelText('Инструкции разработчика')

    expect(
      name.compareDocumentPosition(instructions) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      instructions.compareDocumentPosition(developer) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.getByText('Контекст и инструменты')).toBeInTheDocument()
    expect(screen.getByLabelText('Командная оболочка')).toBeInTheDocument()
    expect(screen.queryByLabelText('Провайдер')).not.toBeInTheDocument()
  })

  it('раскрывает полную форму и не повторяет в ней личные инструкции', async () => {
    const user = userEvent.setup()
    render(<AgentForm mode="create" onCancel={vi.fn()} onSaved={vi.fn()} />)

    await screen.findByLabelText('Базовые инструкции')
    await user.click(
      screen.getByRole('button', { name: 'Показать все настройки' }),
    )

    expect(screen.getByLabelText('Провайдер')).toBeInTheDocument()
    expect(screen.getAllByLabelText('Базовые инструкции')).toHaveLength(1)
    expect(screen.getAllByLabelText('Инструкции разработчика')).toHaveLength(1)
    expect(
      screen.getByRole('button', { name: 'Свернуть до главного' }),
    ).toBeInTheDocument()
  })

  it('создаёт агента с личными инструкциями из одной формы', async () => {
    const onSaved = vi.fn()
    const user = userEvent.setup()
    render(<AgentForm mode="create" onCancel={vi.fn()} onSaved={onSaved} />)

    fireEvent.change(await screen.findByLabelText('Имя агента'), {
      target: { value: 'Писатель' },
    })
    fireEvent.change(screen.getByLabelText('Базовые инструкции'), {
      target: { value: 'Пиши кратко' },
    })
    await user.click(screen.getByRole('button', { name: 'Создать агента' }))

    await waitFor(() => {
      expect(mockedCreateAgent).toHaveBeenCalledWith({
        name: 'Писатель',
        configId: 'config-main',
        settings: { instructions: 'Пиши кратко' },
      })
    })
    expect(onSaved).toHaveBeenCalledWith(agent)
  })

  it('не отправляет форму с пустым именем агента', async () => {
    const user = userEvent.setup()
    render(<AgentForm mode="create" onCancel={vi.fn()} onSaved={vi.fn()} />)

    await screen.findByLabelText('Имя агента')
    await user.click(screen.getByRole('button', { name: 'Создать агента' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Укажите имя агента',
    )
    expect(mockedCreateAgent).not.toHaveBeenCalled()
  })

  it('создаёт новую конфигурацию и только потом разрешает сохранить агента', async () => {
    const user = userEvent.setup()
    render(<AgentForm mode="create" onCancel={vi.fn()} onSaved={vi.fn()} />)

    fireEvent.change(await screen.findByLabelText('Имя агента'), {
      target: { value: 'Писатель' },
    })

    await user.click(
      screen.getByRole('button', { name: 'Создать новую конфигурацию' }),
    )

    expect(
      screen.getByRole('button', { name: 'Создать агента' }),
    ).toBeDisabled()

    fireEvent.change(screen.getByLabelText('Название конфигурации'), {
      target: { value: 'Рабочая' },
    })
    await user.click(
      screen.getByRole('button', { name: 'Создать конфигурацию' }),
    )

    await waitFor(() => {
      expect(mockedCreateConfig).toHaveBeenCalledWith({
        name: 'Рабочая',
        folder: null,
        config: mainConfig.config,
      })
    })

    const save = screen.getByRole('button', { name: 'Создать агента' })
    await waitFor(() => {
      expect(save).toBeEnabled()
    })
    await user.click(save)

    await waitFor(() => {
      expect(mockedCreateAgent).toHaveBeenCalledWith({
        name: 'Писатель',
        configId: 'config-new',
        settings: {},
      })
    })
  })

  it('не даёт создать вторую глобальную конфигурацию .codex', async () => {
    const user = userEvent.setup()
    render(<AgentForm mode="create" onCancel={vi.fn()} onSaved={vi.fn()} />)

    await screen.findByLabelText('Имя агента')
    await user.click(
      screen.getByRole('button', { name: 'Создать новую конфигурацию' }),
    )
    await user.click(screen.getByRole('button', { name: 'Глобально' }))

    expect(
      await screen.findByText('Глобальная конфигурация .codex уже существует'),
    ).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Создать конфигурацию' }),
    )
    expect(mockedCreateConfig).not.toHaveBeenCalled()
  })

  it('показывает компактную форму новой конфигурации с раскрытием до полной', async () => {
    const user = userEvent.setup()
    render(<AgentForm mode="create" onCancel={vi.fn()} onSaved={vi.fn()} />)

    await screen.findByLabelText('Имя агента')
    await user.click(
      screen.getByRole('button', { name: 'Создать новую конфигурацию' }),
    )

    const createConfig = await screen.findByRole('button', {
      name: 'Создать конфигурацию',
    })

    const configForm = createConfig.closest('form')
    expect(configForm).not.toBeNull()
    expect(
      within(configForm as HTMLFormElement).getByLabelText(
        'Командная оболочка',
      ),
    ).toBeInTheDocument()
    expect(
      within(configForm as HTMLFormElement).queryByLabelText('Провайдер'),
    ).not.toBeInTheDocument()

    await user.click(
      within(configForm as HTMLFormElement).getByRole('button', {
        name: 'Показать все настройки',
      }),
    )

    expect(
      within(configForm as HTMLFormElement).getByLabelText('Провайдер'),
    ).toBeInTheDocument()
  })

  it('редактирует имя и главные настройки сохранённого агента', async () => {
    const user = userEvent.setup()
    render(
      <AgentForm
        agent={{ ...agent, settings: { features: { shell_tool: true } } }}
        mode="edit"
        onCancel={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    expect(await screen.findByLabelText('Имя агента')).toHaveValue(
      'Локальный агент',
    )
    const shell = screen.getByLabelText('Командная оболочка')
    expect(shell).toBeChecked()

    fireEvent.change(screen.getByLabelText('Имя агента'), {
      target: { value: 'Обновлённый' },
    })
    await user.click(shell)
    await user.click(
      screen.getByRole('button', { name: 'Сохранить изменения' }),
    )

    await waitFor(() => {
      expect(mockedUpdateAgent).toHaveBeenCalledWith('agent-local', {
        name: 'Обновлённый',
        configId: 'config-main',
        settings: { features: { shell_tool: false } },
      })
    })
  })

  it('снимает явно включённый флажок, совпадающий со значением по умолчанию', async () => {
    const user = userEvent.setup()
    render(
      <AgentForm
        agent={{
          ...agent,
          settings: { skills: { include_instructions: true } },
        }}
        mode="edit"
        onCancel={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    const skills = await screen.findByLabelText('Каталог скилов в контексте')

    expect(skills).toBeChecked()

    await user.click(skills)
    expect(skills).toBeChecked()
    expect(screen.getByText('Наследуется: включено')).toBeInTheDocument()

    await user.click(skills)
    expect(skills).not.toBeChecked()

    await user.click(
      screen.getByRole('button', { name: 'Сохранить изменения' }),
    )

    await waitFor(() => {
      expect(mockedUpdateAgent).toHaveBeenCalledWith('agent-local', {
        name: 'Локальный агент',
        configId: 'config-main',
        settings: { skills: { include_instructions: false } },
      })
    })
  })

  it('оставляет форму открытой и показывает ошибку сохранения', async () => {
    mockedUpdateAgent.mockRejectedValueOnce(new Error('Сервер недоступен'))
    const onSaved = vi.fn()
    const user = userEvent.setup()
    render(
      <AgentForm
        agent={agent}
        mode="edit"
        onCancel={vi.fn()}
        onSaved={onSaved}
      />,
    )

    await screen.findByLabelText('Имя агента')
    await user.click(
      screen.getByRole('button', { name: 'Сохранить изменения' }),
    )

    expect(await screen.findByText('Сервер недоступен')).toBeInTheDocument()
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Имя агента')).toBeInTheDocument()
  })

  it('передаёт отмену наружу без сохранения', async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(
      <AgentForm
        mode="edit"
        agent={agent}
        onCancel={onCancel}
        onSaved={vi.fn()}
      />,
    )

    await screen.findByLabelText('Имя агента')
    await user.click(screen.getByRole('button', { name: 'Отмена' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(mockedUpdateAgent).not.toHaveBeenCalled()
  })

  it('показывает ошибку загрузки и повторяет запрос', async () => {
    mockedFetchConfigs.mockRejectedValueOnce(new Error('Ядро недоступно'))
    const user = userEvent.setup()
    render(<AgentForm mode="create" onCancel={vi.fn()} onSaved={vi.fn()} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ядро недоступно',
    )

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByLabelText('Имя агента')).toBeInTheDocument()
  })

  it('выбирает другую конфигурацию карточкой', async () => {
    mockedFetchConfigs.mockResolvedValue([
      mainConfig,
      { ...newConfig, name: 'Локальная конфигурация' },
    ])
    const user = userEvent.setup()
    render(
      <AgentForm
        agent={agent}
        mode="edit"
        onCancel={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    await screen.findByLabelText('Имя агента')
    const group = screen.getByRole('group', { name: 'Конфигурации' })
    await user.click(
      within(group).getByRole('button', { name: /Локальная конфигурация/ }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Сохранить изменения' }),
    )

    await waitFor(() => {
      expect(mockedUpdateAgent).toHaveBeenCalledWith('agent-local', {
        name: 'Локальный агент',
        configId: 'config-new',
        settings: {},
      })
    })
  })
})
