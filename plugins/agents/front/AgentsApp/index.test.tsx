import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  OPEN_SYSTEM_APP_EVENT,
  type OpenSystemAppEventDetail,
} from '@local-ai/plugin-contracts/front'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createAgent,
  deleteAgent,
  fetchAgentDialogs,
  fetchAgents,
  updateAgent,
} from '../api/agents'
import {
  createAgentConfig,
  fetchAgentConfig,
  fetchAgentConfigDraft,
  fetchAgentConfigSchema,
  fetchAgentConfigs,
  fetchAgentSettingsSchema,
} from '../api/agentConfigs'
import { fetchProviderModels } from '../api/models'
import type {
  AgentConfigSchema,
  AgentConfiguration,
  AgentDialogSummary,
  AgentSummary,
} from '../api/contracts'
import { SnackbarProvider } from '../SnackbarProvider'
import { AgentsApp } from '.'

vi.mock('../api/agents', () => ({
  fetchAgents: vi.fn(),
  fetchAgentDialogs: vi.fn(),
  createAgent: vi.fn(),
  updateAgent: vi.fn(),
  deleteAgent: vi.fn(),
}))

vi.mock('../api/agentConfigs', () => ({
  fetchAgentConfigs: vi.fn(),
  fetchAgentConfig: vi.fn(),
  fetchAgentConfigSchema: vi.fn(),
  fetchAgentSettingsSchema: vi.fn(),
  fetchAgentConfigDraft: vi.fn(),
  createAgentConfig: vi.fn(),
  updateAgentConfig: vi.fn(),
  deleteAgentConfig: vi.fn(),
}))

vi.mock('../api/models', () => ({
  fetchProviderModels: vi.fn(),
}))

const mockedFetchAgents = vi.mocked(fetchAgents)
const mockedFetchAgentDialogs = vi.mocked(fetchAgentDialogs)
const mockedCreateAgent = vi.mocked(createAgent)
const mockedUpdateAgent = vi.mocked(updateAgent)
const mockedDeleteAgent = vi.mocked(deleteAgent)
const mockedFetchConfigs = vi.mocked(fetchAgentConfigs)
const mockedFetchConfig = vi.mocked(fetchAgentConfig)
const mockedFetchSchema = vi.mocked(fetchAgentConfigSchema)
const mockedFetchSettingsSchema = vi.mocked(fetchAgentSettingsSchema)
const mockedFetchDraft = vi.mocked(fetchAgentConfigDraft)
const mockedCreateConfig = vi.mocked(createAgentConfig)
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

const newConfig: AgentConfiguration = {
  ...mainConfig,
  id: 'config-new',
  name: 'Рабочая',
  folder: null,
  filePath: '/project/storage/configs/config-new/config.toml',
}

const mainAgent: AgentSummary = {
  id: 'agent-main',
  name: 'Первый агент',
  configId: mainConfig.id,
  configName: mainConfig.name,
  settings: {},
  createdAt: '2026-12-26T10:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
}

const localAgent: AgentSummary = {
  ...mainAgent,
  id: 'agent-local',
  name: 'Локальный агент',
  configId: localConfig.id,
  configName: localConfig.name,
}

const createdAgent: AgentSummary = {
  ...localAgent,
  id: 'agent-created',
  name: 'Новый агент',
  configId: mainConfig.id,
  configName: mainConfig.name,
}

const oldDialog: AgentDialogSummary = {
  id: 'dialog-old',
  title: 'Старый диалог',
  preview: 'Обсудили релиз',
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
}

const freshDialog: AgentDialogSummary = {
  id: 'dialog-fresh',
  title: 'Свежий диалог',
  preview: 'Проверь сборку',
  createdAt: '2026-12-28T09:00:00.000Z',
  updatedAt: '2026-12-28T09:00:00.000Z',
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
      ],
    },
  ],
  collections: [],
}

const quickSchema: AgentConfigSchema = {
  ...schema,
  groups: [
    ...schema.groups,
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
          default: true,
          quick: true,
        },
      ],
    },
  ],
}

describe('AgentsApp', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockedFetchAgents.mockResolvedValue([mainAgent, localAgent])
    mockedFetchAgentDialogs.mockResolvedValue([oldDialog, freshDialog])
    mockedFetchConfigs.mockResolvedValue([mainConfig, localConfig])
    mockedFetchConfig.mockImplementation(async (id: string) =>
      id === mainConfig.id ? mainConfig : localConfig,
    )
    mockedFetchSchema.mockResolvedValue(schema)
    mockedFetchSettingsSchema.mockResolvedValue(schema)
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
    mockedCreateAgent.mockResolvedValue(createdAgent)
    mockedUpdateAgent.mockResolvedValue({ ...localAgent, name: 'Обновлённый' })
    mockedDeleteAgent.mockResolvedValue(undefined)
    mockedCreateConfig.mockResolvedValue(newConfig)
  })

  it('показывает список агентов, диалоги выбранного агента и открывает диалог', async () => {
    const openSystemApp = vi.fn(
      (event: Event) => (event as CustomEvent<OpenSystemAppEventDetail>).detail,
    )

    window.addEventListener(OPEN_SYSTEM_APP_EVENT, openSystemApp)
    const user = userEvent.setup()
    render(<AgentsApp />)

    expect((await screen.findAllByText('Первый агент')).length).toBeGreaterThan(
      0,
    )
    expect(screen.getAllByText('Локальный агент').length).toBeGreaterThan(0)
    expect(
      screen.queryByRole('button', { name: 'Открыть' }),
    ).not.toBeInTheDocument()

    const localRow = screen.getByRole('button', { name: /Локальный агент/ })

    expect(localRow).toHaveTextContent('Локальный агент')
    expect(localRow).toHaveTextContent('Конфигурация: Локальная конфигурация')

    await user.click(localRow)
    expect(
      screen.queryByRole('button', { name: 'Настроить конфигурацию' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Идентификатор')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Открыть' }),
    ).not.toBeInTheDocument()

    await waitFor(() => {
      expect(mockedFetchAgentDialogs).toHaveBeenLastCalledWith('agent-local')
    })

    const dialogsList = await screen.findByRole('list', {
      name: 'Диалоги агента',
    })

    expect(within(dialogsList).getByText('Свежий диалог')).toBeInTheDocument()
    expect(within(dialogsList).getByText('Старый диалог')).toBeInTheDocument()

    const dialogButtons = within(dialogsList).getAllByRole('button')
    const dialogTexts = dialogButtons.map((button) => button.textContent)

    expect(dialogTexts).toEqual(['Проверь сборку', 'Обсудили релиз'])

    await user.click(
      within(dialogsList).getByRole('button', { name: 'Обсудили релиз' }),
    )

    expect(openSystemApp).toHaveBeenCalledTimes(1)
    expect(openSystemApp.mock.results[0]?.value).toEqual({
      appId: 'main-agent',
      params: { agentId: 'agent-local', sessionId: 'dialog-old' },
    })
    window.removeEventListener(OPEN_SYSTEM_APP_EVENT, openSystemApp)
  })

  it('открывает новый диалог с новым токеном', async () => {
    const openSystemApp = vi.fn(
      (event: Event) => (event as CustomEvent<OpenSystemAppEventDetail>).detail,
    )

    window.addEventListener(OPEN_SYSTEM_APP_EVENT, openSystemApp)
    const user = userEvent.setup()
    render(<AgentsApp />)

    await screen.findAllByText('Первый агент')
    await user.click(screen.getByRole('button', { name: 'Новый диалог' }))
    await user.click(screen.getByRole('button', { name: 'Новый диалог' }))

    expect(openSystemApp).toHaveBeenCalledTimes(2)

    const first = openSystemApp.mock.results[0]
      ?.value as OpenSystemAppEventDetail

    const second = openSystemApp.mock.results[1]
      ?.value as OpenSystemAppEventDetail

    expect(first.appId).toBe('main-agent')
    expect(first.params?.agentId).toBe('agent-main')
    expect(first.params?.sessionId).toBeUndefined()
    expect(first.params?.newDialogId).toEqual(expect.any(String))
    expect(first.params?.newDialogId?.length).toBeGreaterThan(0)
    expect(second.params?.newDialogId).not.toBe(first.params?.newDialogId)
    window.removeEventListener(OPEN_SYSTEM_APP_EVENT, openSystemApp)
  })

  it('показывает загрузку, пустоту и ошибку списка диалогов', async () => {
    mockedFetchAgentDialogs.mockReturnValueOnce(
      new Promise<readonly AgentDialogSummary[]>(() => undefined),
    )

    const view = render(<AgentsApp />)

    await screen.findAllByText('Первый агент')
    expect(await screen.findByText('Загрузка диалогов…')).toBeInTheDocument()

    mockedFetchAgentDialogs.mockResolvedValueOnce([])
    view.unmount()

    render(<AgentsApp />)
    await screen.findAllByText('Первый агент')
    expect(await screen.findByText('Пока нет диалогов.')).toBeInTheDocument()
  })

  it('показывает ошибку диалогов и повторяет загрузку по кнопке', async () => {
    mockedFetchAgentDialogs
      .mockRejectedValueOnce(new Error('Codex недоступен'))
      .mockResolvedValueOnce([oldDialog, freshDialog])

    const user = userEvent.setup()
    render(<AgentsApp />)

    await screen.findAllByText('Первый агент')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Codex недоступен',
    )

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByText('Старый диалог')).toBeInTheDocument()
    expect(mockedFetchAgentDialogs).toHaveBeenCalledTimes(2)
  })

  it('открывает конфигурацию выбранного агента в отдельном приложении', async () => {
    const openSystemApp = vi.fn(
      (event: Event) => (event as CustomEvent<OpenSystemAppEventDetail>).detail,
    )

    window.addEventListener(OPEN_SYSTEM_APP_EVENT, openSystemApp)
    const user = userEvent.setup()
    render(<AgentsApp />)

    await screen.findAllByText('Первый агент')
    await user.click(screen.getByRole('button', { name: /Локальный агент/ }))
    await user.click(screen.getByRole('button', { name: 'Настройки агента' }))
    await user.click(
      screen.getByRole('button', { name: 'Настроить конфигурацию' }),
    )

    expect(openSystemApp).toHaveBeenCalledTimes(1)
    expect(openSystemApp.mock.results[0]?.value).toEqual({
      appId: 'agent-configs',
      params: { configId: 'config-local' },
    })
    window.removeEventListener(OPEN_SYSTEM_APP_EVENT, openSystemApp)
  })

  it('создаёт агента через мастер с индивидуальными настройками', async () => {
    mockedFetchAgents
      .mockResolvedValueOnce([mainAgent, localAgent])
      .mockResolvedValue([mainAgent, localAgent, createdAgent])

    const user = userEvent.setup()
    render(<AgentsApp />)
    await screen.findAllByText('Первый агент')

    await user.click(screen.getByRole('button', { name: 'Создать' }))
    fireEvent.change(screen.getByLabelText('Имя агента'), {
      target: { value: 'Новый агент' },
    })
    await user.click(screen.getByRole('button', { name: 'Далее' }))

    expect(await screen.findByText('Выберите конфигурацию')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    expect(await screen.findByText('Проверьте настройки')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Создать агента' }))

    await waitFor(() => {
      expect(mockedCreateAgent).toHaveBeenCalledWith({
        name: 'Новый агент',
        configId: 'config-main',
        settings: {},
      })
    })
    expect((await screen.findAllByText('Новый агент')).length).toBeGreaterThan(
      0,
    )
  })

  it('создаёт новую конфигурацию из мастера агента и продолжает с ней', async () => {
    const user = userEvent.setup()
    render(<AgentsApp />)
    await screen.findAllByText('Первый агент')

    await user.click(screen.getByRole('button', { name: 'Создать' }))
    fireEvent.change(screen.getByLabelText('Имя агента'), {
      target: { value: 'Писатель' },
    })
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    await user.click(
      await screen.findByRole('button', { name: 'Создать новую конфигурацию' }),
    )

    const configNameInput = screen.getByLabelText('Название конфигурации')
    expect(configNameInput).toHaveValue('Новая конфигурация')
    fireEvent.change(configNameInput, { target: { value: 'Рабочая' } })
    await user.click(
      screen.getByRole('button', { name: 'Создать конфигурацию и продолжить' }),
    )

    await waitFor(() => {
      expect(mockedCreateConfig).toHaveBeenCalledWith({
        name: 'Рабочая',
        folder: null,
        config: mainConfig.config,
      })
    })
    expect(await screen.findByText('Проверьте настройки')).toBeInTheDocument()
    expect(screen.getByText('Рабочая')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Создать агента' }))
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
    render(<AgentsApp />)
    await screen.findAllByText('Первый агент')

    await user.click(screen.getByRole('button', { name: 'Создать' }))
    fireEvent.change(screen.getByLabelText('Имя агента'), {
      target: { value: 'Второй агент' },
    })
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    await user.click(
      await screen.findByRole('button', { name: 'Создать новую конфигурацию' }),
    )
    await user.click(screen.getByRole('button', { name: 'Глобально' }))

    expect(
      await screen.findByText('Глобальная конфигурация .codex уже существует'),
    ).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Создать конфигурацию и продолжить' }),
    )
    expect(mockedCreateConfig).not.toHaveBeenCalled()
  })

  it('редактирует имя и конфигурацию агента через мастер', async () => {
    const user = userEvent.setup()
    render(<AgentsApp />)
    await screen.findAllByText('Локальный агент')

    await user.click(screen.getByRole('button', { name: /Локальный агент/ }))
    await user.click(screen.getByRole('button', { name: 'Настройки агента' }))
    await user.click(screen.getByRole('button', { name: 'Изменить' }))
    expect(screen.getByLabelText('Имя агента')).toHaveValue('Локальный агент')

    fireEvent.change(screen.getByLabelText('Имя агента'), {
      target: { value: 'Обновлённый' },
    })
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    const configGroup = await screen.findByRole('group', {
      name: 'Конфигурации',
    })

    await user.click(
      within(configGroup).getByRole('button', {
        name: /Основная конфигурация/,
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    await user.click(
      screen.getByRole('button', { name: 'Сохранить изменения' }),
    )

    await waitFor(() => {
      expect(mockedUpdateAgent).toHaveBeenCalledWith('agent-local', {
        name: 'Обновлённый',
        configId: 'config-main',
        settings: {},
      })
    })
  })

  it('сохраняет индивидуальные настройки агента из мастера', async () => {
    const user = userEvent.setup()
    render(<AgentsApp />)
    await screen.findAllByText('Первый агент')

    await user.click(screen.getByRole('button', { name: 'Создать' }))
    fireEvent.change(screen.getByLabelText('Имя агента'), {
      target: { value: 'С настройками' },
    })
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    await screen.findByText('Выберите конфигурацию')
    await user.click(screen.getByRole('button', { name: 'Далее' }))

    const instructions = await screen.findByLabelText('Базовые инструкции')
    fireEvent.change(instructions, {
      target: { value: 'Отвечай кратко и по делу' },
    })
    await user.click(screen.getByRole('button', { name: 'Создать агента' }))

    await waitFor(() => {
      expect(mockedCreateAgent).toHaveBeenCalledWith({
        name: 'С настройками',
        configId: 'config-main',
        settings: { instructions: 'Отвечай кратко и по делу' },
      })
    })
  })

  it('удаляет агента только после подтверждения', async () => {
    const user = userEvent.setup()
    render(<AgentsApp />)
    await screen.findAllByText('Локальный агент')

    await user.click(screen.getByRole('button', { name: /Локальный агент/ }))
    await user.click(screen.getByRole('button', { name: 'Настройки агента' }))
    await user.click(screen.getByRole('button', { name: 'Удалить' }))

    const dialog = screen.getByRole('dialog', { name: 'Удалить агента?' })
    expect(within(dialog).getByText(/Локальный агент/)).toBeInTheDocument()
    expect(mockedDeleteAgent).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: 'Удалить' }))

    await waitFor(() => {
      expect(mockedDeleteAgent).toHaveBeenCalledWith('agent-local')
    })
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Удалить агента?' }),
      ).not.toBeInTheDocument()
    })
  })

  it('не отправляет форму с пустым именем агента', async () => {
    const user = userEvent.setup()
    render(<AgentsApp />)
    await screen.findAllByText('Первый агент')

    await user.click(screen.getByRole('button', { name: 'Создать' }))
    await user.click(screen.getByRole('button', { name: 'Далее' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Укажите имя агента')
    expect(mockedCreateAgent).not.toHaveBeenCalled()
  })

  it('показывает простое пустое состояние и создаёт агента одним кликом', async () => {
    mockedFetchAgents.mockResolvedValueOnce([]).mockResolvedValue([mainAgent])
    mockedFetchConfigs.mockResolvedValue([])
    mockedCreateAgent.mockResolvedValue(mainAgent)

    const user = userEvent.setup()
    render(<AgentsApp />)

    expect(
      (await screen.findAllByText('Ни один агент ещё не настроен.')).length,
    ).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'Создать агента' }))

    await waitFor(() => {
      expect(mockedCreateConfig).toHaveBeenCalledWith({
        name: 'Основная конфигурация',
        folder: '.codex',
        configText: mainConfig.configText,
      })
    })
    await waitFor(() => {
      expect(mockedCreateAgent).toHaveBeenCalledWith({
        name: 'ИИ-Агент',
        configId: 'config-new',
      })
    })
  })

  it('создаёт агента с изменённой главной настройкой из пустого состояния', async () => {
    mockedFetchAgents
      .mockResolvedValueOnce([])
      .mockResolvedValue([createdAgent])
    mockedFetchSchema.mockResolvedValue(quickSchema)
    mockedCreateAgent.mockResolvedValue(createdAgent)

    const user = userEvent.setup()
    render(<AgentsApp />)

    expect(
      (await screen.findAllByText('Ни один агент ещё не настроен.')).length,
    ).toBeGreaterThan(0)

    await user.click(await screen.findByLabelText('Командная оболочка'))
    await user.click(screen.getByRole('button', { name: 'Создать агента' }))

    await waitFor(() => {
      expect(mockedCreateAgent).toHaveBeenCalledWith({
        name: 'ИИ-Агент',
        configId: 'config-main',
        settings: { features: { shell_tool: false } },
      })
    })
  })

  it('переключает вид карточки шестерёнкой и возвращает диалоги при смене агента', async () => {
    const user = userEvent.setup()
    render(<AgentsApp />)

    expect(
      await screen.findByRole('list', { name: 'Диалоги агента' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Идентификатор')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Настройки агента' }))

    expect(screen.getByText('Идентификатор')).toBeInTheDocument()
    expect(
      screen.queryByRole('list', { name: 'Диалоги агента' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Локальный агент/ }))

    expect(
      await screen.findByRole('list', { name: 'Диалоги агента' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Идентификатор')).not.toBeInTheDocument()
  })

  it('сворачивает длинное превью диалога и раскрывает его по кнопке', async () => {
    const longPreview = 'Очень длинное первое сообщение диалога. '
      .repeat(10)
      .trim()

    mockedFetchAgentDialogs.mockResolvedValue([
      { ...oldDialog, preview: longPreview },
    ])

    const user = userEvent.setup()
    render(<AgentsApp />)

    const dialogsList = await screen.findByRole('list', {
      name: 'Диалоги агента',
    })

    expect(
      within(dialogsList).getByText(`${longPreview.slice(0, 200)}…`),
    ).toBeInTheDocument()

    await user.click(
      within(dialogsList).getByRole('button', { name: 'Показать полностью' }),
    )

    expect(within(dialogsList).getByText(longPreview)).toBeInTheDocument()
  })

  it('сбрасывает прокрутку правой колонки при выборе другого агента', async () => {
    const user = userEvent.setup()
    render(<AgentsApp />)

    await screen.findAllByText('Первый агент')

    const main = screen.getByRole('region', { name: 'Выбранный агент' })
    main.scrollTop = 240
    expect(main.scrollTop).toBe(240)

    await user.click(screen.getByRole('button', { name: /Локальный агент/ }))

    expect(main.scrollTop).toBe(0)
  })

  it('показывает быстрые настройки на шаге новой конфигурации мастера', async () => {
    mockedFetchSchema.mockResolvedValue(quickSchema)
    const user = userEvent.setup()
    render(<AgentsApp />)
    await screen.findAllByText('Первый агент')

    await user.click(screen.getByRole('button', { name: 'Создать' }))
    fireEvent.change(screen.getByLabelText('Имя агента'), {
      target: { value: 'Писатель' },
    })
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    await user.click(
      await screen.findByRole('button', { name: 'Создать новую конфигурацию' }),
    )

    const shell = await screen.findByLabelText('Командная оболочка')
    expect(shell).toBeChecked()
    await user.click(shell)
    expect(shell).not.toBeChecked()

    await user.click(
      screen.getByRole('button', { name: 'Создать конфигурацию и продолжить' }),
    )

    await waitFor(() => {
      expect(mockedCreateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          config: { ...mainConfig.config, features: { shell_tool: false } },
        }),
      )
    })
  })

  it('показывает быстрые настройки на шаге индивидуальных настроек мастера', async () => {
    mockedFetchSchema.mockResolvedValue(quickSchema)
    mockedFetchSettingsSchema.mockResolvedValue(quickSchema)
    const user = userEvent.setup()
    render(<AgentsApp />)
    await screen.findAllByText('Первый агент')

    await user.click(screen.getByRole('button', { name: 'Создать' }))
    fireEvent.change(screen.getByLabelText('Имя агента'), {
      target: { value: 'Писатель' },
    })
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    await user.click(screen.getByRole('button', { name: 'Далее' }))

    expect(await screen.findByText('Проверьте настройки')).toBeInTheDocument()
    await user.click(screen.getByLabelText('Командная оболочка'))
    await user.click(screen.getByRole('button', { name: 'Создать агента' }))

    await waitFor(() => {
      expect(mockedCreateAgent).toHaveBeenCalledWith({
        name: 'Писатель',
        configId: 'config-main',
        settings: { features: { shell_tool: false } },
      })
    })
  })

  it('на шаге новой конфигурации показывает компактную форму с раскрытием до полной', async () => {
    mockedFetchSchema.mockResolvedValue(quickSchema)
    const user = userEvent.setup()
    render(<AgentsApp />)
    await screen.findAllByText('Первый агент')

    await user.click(screen.getByRole('button', { name: 'Создать' }))
    fireEvent.change(screen.getByLabelText('Имя агента'), {
      target: { value: 'Писатель' },
    })
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    await user.click(
      await screen.findByRole('button', { name: 'Создать новую конфигурацию' }),
    )

    expect(
      await screen.findByText('Контекст и инструменты'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Командная оболочка')).toBeInTheDocument()
    expect(screen.queryByLabelText('Провайдер')).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Показать все настройки' }),
    )

    expect(screen.getByLabelText('Провайдер')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Свернуть до главного' }),
    ).toBeInTheDocument()
  })

  it('на шаге проверки показывает полную форму индивидуальных настроек', async () => {
    mockedFetchSchema.mockResolvedValue(quickSchema)
    mockedFetchSettingsSchema.mockResolvedValue(quickSchema)
    const user = userEvent.setup()
    render(<AgentsApp />)
    await screen.findAllByText('Первый агент')

    await user.click(screen.getByRole('button', { name: 'Создать' }))
    fireEvent.change(screen.getByLabelText('Имя агента'), {
      target: { value: 'Писатель' },
    })
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    await screen.findByText('Выберите конфигурацию')
    await user.click(screen.getByRole('button', { name: 'Далее' }))

    expect(await screen.findByText('Проверьте настройки')).toBeInTheDocument()
    expect(screen.getByLabelText('Базовые инструкции')).toBeInTheDocument()
    expect(screen.getByLabelText('Командная оболочка')).toBeInTheDocument()
    expect(screen.queryByText('Контекст и инструменты')).not.toBeInTheDocument()
  })

  it('в редактировании агента показывает компактную форму и раскрывает до полной', async () => {
    mockedFetchSchema.mockResolvedValue(quickSchema)
    mockedFetchSettingsSchema.mockResolvedValue(quickSchema)
    const user = userEvent.setup()
    render(<AgentsApp />)
    await screen.findAllByText('Локальный агент')

    await user.click(screen.getByRole('button', { name: /Локальный агент/ }))
    await user.click(screen.getByRole('button', { name: 'Настройки агента' }))
    await user.click(screen.getByRole('button', { name: 'Изменить' }))
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    await screen.findByText('Выберите конфигурацию')
    await user.click(screen.getByRole('button', { name: 'Далее' }))

    expect(await screen.findByText('Проверьте настройки')).toBeInTheDocument()
    expect(screen.getByText('Контекст и инструменты')).toBeInTheDocument()
    expect(
      screen.queryByLabelText('Базовые инструкции'),
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Показать все настройки' }),
    )

    expect(screen.getByLabelText('Базовые инструкции')).toBeInTheDocument()
  })

  it('сохраняет главную настройку, показывает успех и закрывает настройки', async () => {
    mockedFetchSchema.mockResolvedValue(quickSchema)

    const user = userEvent.setup()
    render(
      <SnackbarProvider>
        <AgentsApp />
      </SnackbarProvider>,
    )

    await user.click(
      await screen.findByRole('button', { name: 'Настройки агента' }),
    )

    const shell = await screen.findByLabelText('Командная оболочка')
    expect(shell).toBeChecked()
    await user.click(shell)
    expect(mockedUpdateAgent).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => {
      expect(mockedUpdateAgent).toHaveBeenCalledWith(mainAgent.id, {
        settings: { features: { shell_tool: false } },
      })
    })
    expect(
      await screen.findByText('Настройки агента сохранены'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Изменить' }),
    ).not.toBeInTheDocument()
  })

  it('оставляет настройки открытыми и показывает ошибку, если сохранить не удалось', async () => {
    mockedFetchSchema.mockResolvedValue(quickSchema)
    mockedUpdateAgent.mockRejectedValueOnce(new Error('Сервер недоступен'))

    const user = userEvent.setup()
    render(
      <SnackbarProvider>
        <AgentsApp />
      </SnackbarProvider>,
    )

    await user.click(
      await screen.findByRole('button', { name: 'Настройки агента' }),
    )
    await screen.findByLabelText('Командная оболочка')
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect(await screen.findByText('Сервер недоступен')).toBeInTheDocument()
    expect(
      screen.queryByText('Настройки агента сохранены'),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Изменить' })).toBeInTheDocument()
  })

  it('закрывает настройки агента по кнопке «Отмена» без сохранения', async () => {
    mockedFetchSchema.mockResolvedValue(quickSchema)

    const user = userEvent.setup()
    render(<AgentsApp />)

    await user.click(
      await screen.findByRole('button', { name: 'Настройки агента' }),
    )

    const shell = await screen.findByLabelText('Командная оболочка')
    expect(shell).toBeChecked()
    await user.click(shell)
    expect(shell).not.toBeChecked()

    await user.click(screen.getByRole('button', { name: 'Отмена' }))

    expect(
      screen.queryByRole('button', { name: 'Изменить' }),
    ).not.toBeInTheDocument()
    expect(mockedUpdateAgent).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Настройки агента' }))
    expect(await screen.findByLabelText('Командная оболочка')).toBeChecked()
  })
})
