import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createAgentConfig,
  deleteAgentConfig,
  fetchAgentConfigDraft,
  fetchAgentConfigSchema,
  fetchAgentConfigs,
  updateAgentConfig,
} from '../api/agentConfigs'
import { fetchProviderModels } from '../api/models'
import type { AgentConfigSchema, AgentConfiguration } from '../api/contracts'
import { ConfigsApp } from '.'

vi.mock('../api/agentConfigs', () => ({
  fetchAgentConfigs: vi.fn(),
  fetchAgentConfigSchema: vi.fn(),
  fetchAgentConfigDraft: vi.fn(),
  createAgentConfig: vi.fn(),
  updateAgentConfig: vi.fn(),
  deleteAgentConfig: vi.fn(),
}))

vi.mock('../api/models', () => ({
  fetchProviderModels: vi.fn(),
}))

const mockedFetchConfigs = vi.mocked(fetchAgentConfigs)
const mockedFetchSchema = vi.mocked(fetchAgentConfigSchema)
const mockedFetchDraft = vi.mocked(fetchAgentConfigDraft)
const mockedCreateConfig = vi.mocked(createAgentConfig)
const mockedUpdateConfig = vi.mocked(updateAgentConfig)
const mockedDeleteConfig = vi.mocked(deleteAgentConfig)
const mockedFetchModels = vi.mocked(fetchProviderModels)

const mainConfig: AgentConfiguration = {
  id: 'config-main',
  name: 'Основная конфигурация',
  folder: '.codex',
  configText:
    'model = "gpt-5"\nmodel_provider = "polza"\n\n[model_providers.polza]\nbase_url = "https://polza.ai/api/v1/"\n',
  config: {
    model: 'gpt-5',
    model_provider: 'polza',
    model_providers: {
      polza: { base_url: 'https://polza.ai/api/v1/' },
    },
  },
  issues: [],
  filePath: '/project/.codex/config.toml',
  createdAt: '2026-12-26T10:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
}

const localConfig: AgentConfiguration = {
  ...mainConfig,
  id: 'config-local',
  name: 'Локальная конфигурация',
  folder: null,
  config: { model: 'local-model', model_provider: 'local' },
  filePath: '/project/storage/configs/config-local/config.toml',
}

const createdConfig: AgentConfiguration = {
  ...mainConfig,
  id: 'config-created',
  name: 'Вторая конфигурация',
  folder: null,
  filePath: '/project/storage/configs/config-created/config.toml',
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
        {
          path: ['base_url'],
          label: 'Базовый URL API',
          description: 'Адрес API провайдера',
          type: 'text',
        },
        {
          path: ['env_key'],
          label: 'Переменная с ключом',
          description: 'Имя переменной окружения с API-ключом',
          type: 'text',
        },
        {
          path: ['wire_api'],
          label: 'Протокол API',
          description: 'Какой API использует провайдер',
          type: 'select',
          options: [
            { value: 'responses', label: 'Responses' },
            { value: 'chat', label: 'Chat' },
          ],
        },
      ],
    },
  ],
}

describe('ConfigsApp', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockedFetchConfigs.mockResolvedValue([mainConfig, localConfig])
    mockedFetchSchema.mockResolvedValue(schema)
    mockedFetchDraft.mockResolvedValue({
      exists: false,
      configText: mainConfig.configText,
      config: mainConfig.config,
      issues: [],
    })
    mockedFetchModels.mockResolvedValue({
      models: [{ id: 'gpt-5', name: 'GPT-5' }],
      error: undefined,
    })
    mockedCreateConfig.mockResolvedValue(createdConfig)
    mockedUpdateConfig.mockResolvedValue({
      ...mainConfig,
      name: 'Переименованная',
    })
    mockedDeleteConfig.mockResolvedValue(undefined)
  })

  it('показывает список конфигураций, детали и переключает выбор', async () => {
    const user = userEvent.setup()
    render(<ConfigsApp />)

    expect(
      (await screen.findAllByText('Основная конфигурация')).length,
    ).toBeGreaterThan(0)
    expect(
      screen.getAllByText('Провайдер: polza · Модель: gpt-5').length,
    ).toBeGreaterThan(0)
    expect(screen.getByText(mainConfig.filePath)).toBeInTheDocument()
    expect(screen.getByText('Глобально · .codex')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /Локальная конфигурация/ }),
    )

    expect(
      screen.getAllByText('Провайдер: local · Модель: local-model').length,
    ).toBeGreaterThan(0)
    expect(screen.getByText(localConfig.filePath)).toBeInTheDocument()
    expect(screen.getByText('Локально · storage/configs')).toBeInTheDocument()
  })

  it('создаёт новую конфигурацию с готовым шаблоном', async () => {
    const user = userEvent.setup()
    render(<ConfigsApp />)
    await screen.findAllByText('Основная конфигурация')

    await user.click(screen.getByRole('button', { name: 'Создать' }))

    const nameInput = await screen.findByLabelText('Название конфигурации')
    expect(nameInput).toHaveValue('Новая конфигурация')
    expect(screen.getByLabelText('Провайдер')).toHaveValue('polza')
    fireEvent.change(nameInput, { target: { value: 'Вторая конфигурация' } })
    await user.click(
      screen.getByRole('button', { name: 'Создать конфигурацию' }),
    )

    await waitFor(() => {
      expect(mockedCreateConfig).toHaveBeenCalledWith({
        name: 'Вторая конфигурация',
        folder: null,
        config: mainConfig.config,
      })
    })
    expect(
      (await screen.findAllByText('Вторая конфигурация')).length,
    ).toBeGreaterThan(0)
  })

  it('создаёт глобальную конфигурацию по явному выбору расположения', async () => {
    mockedFetchConfigs.mockResolvedValue([localConfig])
    const user = userEvent.setup()
    render(<ConfigsApp />)
    await screen.findAllByText('Локальная конфигурация')

    await user.click(screen.getByRole('button', { name: 'Создать' }))
    await user.click(screen.getByRole('button', { name: 'Глобально' }))
    await waitFor(() => {
      expect(mockedFetchDraft).toHaveBeenCalledWith('.codex')
    })
    fireEvent.change(screen.getByLabelText('Название конфигурации'), {
      target: { value: 'Глобальная конфигурация' },
    })
    await user.click(
      screen.getByRole('button', { name: 'Создать конфигурацию' }),
    )

    await waitFor(() => {
      expect(mockedCreateConfig).toHaveBeenCalledWith({
        name: 'Глобальная конфигурация',
        folder: '.codex',
        config: mainConfig.config,
      })
    })
  })

  it('не даёт создать вторую глобальную конфигурацию .codex', async () => {
    const user = userEvent.setup()
    render(<ConfigsApp />)
    await screen.findAllByText('Основная конфигурация')

    await user.click(screen.getByRole('button', { name: 'Создать' }))
    await user.click(screen.getByRole('button', { name: 'Глобально' }))
    await user.click(
      screen.getByRole('button', { name: 'Создать конфигурацию' }),
    )

    expect(
      await screen.findByText('Глобальная конфигурация .codex уже существует'),
    ).toBeInTheDocument()
    expect(mockedCreateConfig).not.toHaveBeenCalled()
  })

  it('редактирует имя и провайдера существующей конфигурации', async () => {
    const user = userEvent.setup()
    render(<ConfigsApp />)
    await screen.findAllByText('Основная конфигурация')

    await user.click(screen.getByRole('button', { name: 'Изменить' }))
    const nameInput = screen.getByLabelText('Название конфигурации')
    expect(nameInput).toHaveValue('Основная конфигурация')
    fireEvent.change(nameInput, { target: { value: 'Переименованная' } })
    await user.selectOptions(screen.getByLabelText('Провайдер'), '__new__')
    const providerForm = within(
      screen.getByRole('group', { name: 'Новый провайдер' }),
    )

    fireEvent.change(providerForm.getByLabelText('Идентификатор'), {
      target: { value: 'second' },
    })
    fireEvent.change(providerForm.getByLabelText('Название'), {
      target: { value: 'Второй провайдер' },
    })
    fireEvent.change(providerForm.getByLabelText('Базовый URL API'), {
      target: { value: 'https://example.test/v1/' },
    })
    await user.click(
      providerForm.getByRole('button', { name: 'Добавить провайдера' }),
    )
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => {
      expect(mockedUpdateConfig).toHaveBeenCalledWith('config-main', {
        name: 'Переименованная',
        config: expect.objectContaining({
          model_provider: 'second',
          model_providers: expect.objectContaining({
            second: expect.objectContaining({
              name: 'Второй провайдер',
              base_url: 'https://example.test/v1/',
              env_key: 'POLZA_API_KEY',
            }),
          }),
        }),
      })
    })
  })

  it('показывает отказ сервера при удалении используемой конфигурации', async () => {
    mockedDeleteConfig.mockRejectedValue(
      new Error('Конфигурацию использует агентов: 1'),
    )
    const user = userEvent.setup()
    render(<ConfigsApp />)
    await screen.findAllByText('Основная конфигурация')

    await user.click(screen.getByRole('button', { name: 'Удалить' }))
    const dialog = screen.getByRole('dialog', { name: 'Удалить конфигурацию?' })
    await user.click(within(dialog).getByRole('button', { name: 'Удалить' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Конфигурацию использует агентов: 1',
    )
    expect(
      screen.queryByRole('dialog', { name: 'Удалить конфигурацию?' }),
    ).not.toBeInTheDocument()
  })

  it('удаляет неиспользуемую конфигурацию только после подтверждения', async () => {
    const user = userEvent.setup()
    render(<ConfigsApp />)
    await screen.findAllByText('Основная конфигурация')

    await user.click(screen.getByRole('button', { name: 'Удалить' }))
    expect(mockedDeleteConfig).not.toHaveBeenCalled()

    const dialog = screen.getByRole('dialog', { name: 'Удалить конфигурацию?' })
    expect(
      within(dialog).getByText(/Основная конфигурация/),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Удалить' }))

    await waitFor(() => {
      expect(mockedDeleteConfig).toHaveBeenCalledWith('config-main')
    })
    await waitFor(() => {
      expect(screen.queryByText(mainConfig.filePath)).not.toBeInTheDocument()
    })
  })
})
