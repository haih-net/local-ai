import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { OPEN_SYSTEM_APP_EVENT } from '@local-ai/plugin-contracts/front'
import type { OpenSystemAppEventDetail } from '@local-ai/plugin-contracts/front'

import { createAgent, fetchAgentDialog, fetchAgents } from '../api/agents'

import {
  createAgentConfig,
  fetchAgentConfigDraft,
  fetchAgentConfigSchema,
  fetchAgentConfigs,
  fetchAgentSettingsSchema,
} from '../api/agentConfigs'
import { fetchProviderModels } from '../api/models'
import { cancelAgentMessage, streamAgentMessage } from '../api/agentStream'
import type {
  AgentActivityEvent,
  AgentConfigSchema,
  AgentConfiguration,
  AgentDialog,
  AgentSummary,
} from '../api/contracts'
import { ONBOARDING_DISMISSED_STORAGE_KEY } from './storage'
import { MainAgentApp } from '.'

vi.mock('../api/agents', () => ({
  fetchAgents: vi.fn(),
  fetchAgentDialog: vi.fn(),
  fetchAgentDialogs: vi.fn(),
  createAgent: vi.fn(),
}))

vi.mock('../api/agentConfigs', () => ({
  fetchAgentConfigs: vi.fn(),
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

vi.mock('../api/agentStream', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/agentStream')>()
  return {
    ...actual,
    streamAgentMessage: vi.fn(),
    resumeAgentMessage: vi.fn(),
    cancelAgentMessage: vi.fn(),
  }
})

const mockedFetchAgents = vi.mocked(fetchAgents)
const mockedFetchAgentDialog = vi.mocked(fetchAgentDialog)
const mockedCreateAgent = vi.mocked(createAgent)
const mockedFetchConfigs = vi.mocked(fetchAgentConfigs)
const mockedFetchSchema = vi.mocked(fetchAgentConfigSchema)
const mockedFetchSettingsSchema = vi.mocked(fetchAgentSettingsSchema)
const mockedFetchDraft = vi.mocked(fetchAgentConfigDraft)
const mockedCreateConfig = vi.mocked(createAgentConfig)
const mockedFetchModels = vi.mocked(fetchProviderModels)
const mockedStream = vi.mocked(streamAgentMessage)
const mockedCancel = vi.mocked(cancelAgentMessage)

const mainAgent: AgentSummary = {
  id: 'agent-main',
  name: 'Первый агент',
  configId: 'config-main',
  configName: 'Основная конфигурация',
  settings: {},
  createdAt: '2026-12-26T10:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
}

const localAgent: AgentSummary = {
  ...mainAgent,
  id: 'agent-local',
  name: 'Локальный агент',
  configId: 'config-local',
  configName: 'Локальная конфигурация',
}

const dialogHistory: AgentDialog = {
  id: 'dialog-42',
  title: 'Старый диалог',
  preview: 'Как дела?',
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:05:00.000Z',
  messages: [
    {
      role: 'user',
      text: 'Привет',
      createdAt: '2026-12-20T10:00:00.000Z',
    },
    {
      role: 'assistant',
      text: 'Здравствуйте',
      createdAt: '2026-12-20T10:01:00.000Z',
    },
    {
      role: 'user',
      text: 'Как дела?',
      createdAt: '2026-12-20T10:04:00.000Z',
    },
    {
      role: 'assistant',
      text: 'Отлично',
      createdAt: '2026-12-20T10:05:00.000Z',
    },
  ],
}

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

const configSchema: AgentConfigSchema = {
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
  collections: [],
}

type TestEvent = Partial<Omit<AgentActivityEvent, 'type' | 'payload'>> &
  Pick<AgentActivityEvent, 'type' | 'payload'>

/** Создаёт событие SSE-потока для проверки окна диалога. */
const createStreamEvent = ({
  sequence,
  type,
  payload,
  ...overrides
}: TestEvent & { readonly sequence: number }): AgentActivityEvent => ({
  sequence,
  source: 'message',
  type,
  agentId: mainAgent.id,
  invocationId: 'inv-1',
  payload,
  createdAt: '2026-12-25T10:00:00.000Z',
  ...overrides,
})

/** Вводит сообщение и нажимает кнопку отправки в окне диалога. */
const sendMessage = async (
  user: ReturnType<typeof userEvent.setup>,
  text: string,
): Promise<void> => {
  await user.type(screen.getByLabelText('Сообщение агенту'), text)
  await user.click(screen.getByRole('button', { name: 'Отправить' }))
}

describe('MainAgentApp', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    window.localStorage.clear()
    mockedFetchAgents.mockResolvedValue([mainAgent])
    mockedFetchAgentDialog.mockResolvedValue(dialogHistory)
    mockedFetchConfigs.mockResolvedValue([mainConfig])
    mockedFetchSchema.mockResolvedValue(configSchema)
    mockedFetchSettingsSchema.mockResolvedValue(configSchema)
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
    mockedCreateConfig.mockResolvedValue(mainConfig)
    mockedCreateAgent.mockResolvedValue(mainAgent)
  })

  it('показывает в шапке только имя агента и выпадающее меню с его данными', async () => {
    const user = userEvent.setup()
    render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    expect(screen.queryByText(/Конфигурация/)).not.toBeInTheDocument()
    expect(screen.queryByText('agent-main')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Агенты' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('menu', { name: 'Данные агента' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Данные агента' }))

    const menu = screen.getByRole('menu', { name: 'Данные агента' })

    expect(within(menu).getByText('Первый агент')).toBeInTheDocument()
    expect(within(menu).getByText('Основная конфигурация')).toBeInTheDocument()
    expect(within(menu).getByText('agent-main')).toBeInTheDocument()

    await user.keyboard('{Escape}')

    expect(
      screen.queryByRole('menu', { name: 'Данные агента' }),
    ).not.toBeInTheDocument()
  })

  it('открывает выбранный диалог по sessionId и продолжает тот же тред', async () => {
    mockedStream
      .mockImplementationOnce(async (_request, options) => {
        options.onEvent(
          createStreamEvent({
            sequence: 1,
            type: 'message.completed',
            payload: { content: 'Продолжаю', sessionId: 'dialog-42' },
          }),
        )
      })
      .mockImplementationOnce(async (_request, options) => {
        options.onEvent(
          createStreamEvent({
            sequence: 2,
            type: 'message.completed',
            payload: { content: 'Ещё ответ', sessionId: 'dialog-42' },
          }),
        )
      })

    const user = userEvent.setup()
    render(
      <MainAgentApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-42' }}
      />,
    )

    expect(await screen.findByText('Привет')).toBeInTheDocument()
    expect(screen.getByText('Здравствуйте')).toBeInTheDocument()
    expect(screen.getByText('Как дела?')).toBeInTheDocument()
    expect(screen.getByText('Отлично')).toBeInTheDocument()
    expect(mockedFetchAgentDialog).toHaveBeenCalledWith(
      'agent-main',
      'dialog-42',
    )

    await sendMessage(user, 'Продолжаем')

    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(1)
    })

    await screen.findByText('Продолжаю')
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Остановить' }),
      ).not.toBeInTheDocument()
    })

    await sendMessage(user, 'И ещё раз')
    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(2)
    })

    const firstRequest = mockedStream.mock.calls[0]?.[0]
    const secondRequest = mockedStream.mock.calls[1]?.[0]

    expect(firstRequest).toMatchObject({
      agentId: 'agent-main',
      message: 'Продолжаем',
      sessionId: 'dialog-42',
    })
    expect(secondRequest).toMatchObject({
      agentId: 'agent-main',
      message: 'И ещё раз',
      sessionId: 'dialog-42',
    })
  })

  it('показывает загрузку истории диалога', async () => {
    mockedFetchAgentDialog.mockReturnValueOnce(
      new Promise<AgentDialog>(() => undefined),
    )

    render(
      <MainAgentApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-42' }}
      />,
    )

    await screen.findByText('Первый агент')
    expect(
      await screen.findByText('Загрузка истории диалога…'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Сообщение агенту')).toBeDisabled()
  })

  it('показывает ошибку истории диалога и загружает её по кнопке «Повторить»', async () => {
    mockedFetchAgentDialog
      .mockRejectedValueOnce(new Error('Диалог dialog-42 не найден'))
      .mockResolvedValueOnce(dialogHistory)

    const user = userEvent.setup()
    render(
      <MainAgentApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-42' }}
      />,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Диалог dialog-42 не найден',
    )
    expect(screen.getByLabelText('Сообщение агенту')).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByText('Здравствуйте')).toBeInTheDocument()
    expect(mockedFetchAgentDialog).toHaveBeenCalledTimes(2)
  })

  it('показывает предупреждение о неполной истории и не стирает сообщения при ошибке повтора', async () => {
    mockedFetchAgentDialog
      .mockResolvedValueOnce({
        ...dialogHistory,
        warning: 'Часть истории диалога не загружена: Внутренняя ошибка Codex',
      })
      .mockRejectedValueOnce(new Error('Сервер недоступен'))

    const user = userEvent.setup()
    render(
      <MainAgentApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-42' }}
      />,
    )

    expect(await screen.findByText('Здравствуйте')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Часть истории диалога не загружена',
    )
    expect(screen.getByLabelText('Сообщение агенту')).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Сервер недоступен',
    )
    expect(screen.getByText('Здравствуйте')).toBeInTheDocument()
  })

  it('показывает пустой открытый диалог', async () => {
    mockedFetchAgentDialog.mockResolvedValueOnce({
      ...dialogHistory,
      messages: [],
    })

    render(
      <MainAgentApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-empty' }}
      />,
    )

    expect(
      await screen.findByText(
        'В этом диалоге пока нет сообщений. Напишите сообщение — оно продолжит этот тред.',
      ),
    ).toBeInTheDocument()
  })

  it('начинает новый тред по запросу нового диалога и не продолжает прежний', async () => {
    mockedStream.mockImplementation(async (_request, options) => {
      options.onEvent(
        createStreamEvent({
          sequence: 1,
          type: 'message.completed',
          payload: { content: 'Готово' },
        }),
      )
    })

    const user = userEvent.setup()
    const view = render(
      <MainAgentApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-42' }}
      />,
    )

    expect(await screen.findByText('Здравствуйте')).toBeInTheDocument()

    await sendMessage(user, 'Сообщение в открытом диалоге')
    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(1)
    })
    await screen.findByText('Готово')

    view.rerender(
      <MainAgentApp
        params={{ agentId: 'agent-main', newDialogId: 'new-dialog-1' }}
      />,
    )

    await waitFor(() => {
      expect(screen.queryByText('Здравствуйте')).not.toBeInTheDocument()
    })
    expect(
      screen.queryByText('Сообщение в открытом диалоге'),
    ).not.toBeInTheDocument()

    await sendMessage(user, 'Новый тред')

    expect(await screen.findByText('Готово')).toBeInTheDocument()
    expect(mockedStream).toHaveBeenCalledTimes(2)
    expect(mockedStream.mock.calls[1]?.[0]).toMatchObject({
      agentId: 'agent-main',
      message: 'Новый тред',
    })
    expect(mockedStream.mock.calls[1]?.[0]?.sessionId).toBeUndefined()
  })

  it('повторный «Новый диалог» после сообщения начинает новый тред', async () => {
    mockedStream
      .mockImplementationOnce(async (_request, options) => {
        options.onEvent(
          createStreamEvent({
            sequence: 1,
            type: 'message.completed',
            payload: {
              content: 'Ответ в старом треде',
              sessionId: 'dialog-42',
            },
          }),
        )
      })
      .mockImplementationOnce(async (_request, options) => {
        options.onEvent(
          createStreamEvent({
            sequence: 1,
            type: 'session.changed',
            payload: { sessionId: 'dialog-new-1' },
          }),
        )
        options.onEvent(
          createStreamEvent({
            sequence: 2,
            type: 'message.completed',
            payload: {
              content: 'Ответ в новом треде',
              sessionId: 'dialog-new-1',
            },
          }),
        )
      })
      .mockImplementation(async (_request, options) => {
        options.onEvent(
          createStreamEvent({
            sequence: 3,
            type: 'message.completed',
            payload: { content: 'Продолжение нового треда' },
          }),
        )
      })

    const user = userEvent.setup()
    const view = render(
      <MainAgentApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-42' }}
      />,
    )

    expect(await screen.findByText('Здравствуйте')).toBeInTheDocument()

    await sendMessage(user, 'Первое сообщение')
    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(1)
    })
    await screen.findByText('Ответ в старом треде')

    view.rerender(
      <MainAgentApp
        params={{ agentId: 'agent-main', newDialogId: 'new-dialog-1' }}
      />,
    )

    await waitFor(() => {
      expect(screen.queryByText('Ответ в старом треде')).not.toBeInTheDocument()
    })

    await sendMessage(user, 'Второе сообщение')
    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(2)
    })
    await screen.findByText('Ответ в новом треде')

    expect(mockedStream.mock.calls[1]?.[0]?.sessionId).toBeUndefined()

    await sendMessage(user, 'Третье сообщение')
    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(3)
    })
    await screen.findByText('Продолжение нового треда')

    expect(mockedStream.mock.calls[2]?.[0]?.sessionId).toBe('dialog-new-1')

    view.rerender(
      <MainAgentApp
        params={{ agentId: 'agent-main', newDialogId: 'new-dialog-2' }}
      />,
    )

    await waitFor(() => {
      expect(screen.queryByText('Ответ в новом треде')).not.toBeInTheDocument()
    })

    await sendMessage(user, 'Четвёртое сообщение')
    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(4)
    })
    await screen.findByText('Продолжение нового треда')

    expect(mockedStream.mock.calls[3]?.[0]?.sessionId).toBeUndefined()
  })

  it('ведёт параллельные окна чата с независимыми sessionId', async () => {
    mockedStream.mockImplementation(async (request, options) => {
      const newSessionId =
        request.message === 'Первый вопрос'
          ? 'session-first'
          : request.message === 'Второй вопрос'
            ? 'session-second'
            : undefined

      options.onEvent(
        createStreamEvent({
          sequence: 1,
          type: 'message.completed',
          payload: {
            content: `Ответ: ${request.message}`,
            ...(newSessionId === undefined ? {} : { sessionId: newSessionId }),
          },
        }),
      )
    })

    const user = userEvent.setup()
    const firstWindow = render(
      <MainAgentApp params={{ agentId: 'agent-main' }} />,
    )

    const secondWindow = render(
      <MainAgentApp params={{ agentId: 'agent-main' }} />,
    )

    const first = within(firstWindow.container)
    const second = within(secondWindow.container)

    await first.findByText('Первый агент')
    await second.findByText('Первый агент')

    /** Отправляет сообщение в конкретном окне чата. */
    const sendInWindow = async (
      view: ReturnType<typeof within>,
      text: string,
    ): Promise<void> => {
      await user.type(view.getByLabelText('Сообщение агенту'), text)
      await user.click(view.getByRole('button', { name: 'Отправить' }))
    }

    await sendInWindow(first, 'Первый вопрос')
    await first.findByText('Ответ: Первый вопрос')

    await sendInWindow(second, 'Второй вопрос')
    await second.findByText('Ответ: Второй вопрос')

    await sendInWindow(first, 'Продолжение первого')
    await first.findByText('Ответ: Продолжение первого')

    await sendInWindow(second, 'Продолжение второго')
    await second.findByText('Ответ: Продолжение второго')

    const requestByMessage = (message: string) =>
      mockedStream.mock.calls
        .map((call) => call[0])
        .find((request) => request.message === message)

    expect(requestByMessage('Первый вопрос')?.sessionId).toBeUndefined()
    expect(requestByMessage('Второй вопрос')?.sessionId).toBeUndefined()
    expect(requestByMessage('Продолжение первого')?.sessionId).toBe(
      'session-first',
    )
    expect(requestByMessage('Продолжение второго')?.sessionId).toBe(
      'session-second',
    )
    expect(first.queryByText('Ответ: Второй вопрос')).not.toBeInTheDocument()
    expect(second.queryByText('Ответ: Первый вопрос')).not.toBeInTheDocument()
  })

  it('оставляет открытый диалог, когда окно агента открывают без sessionId повторно', async () => {
    mockedStream.mockImplementation(async (_request, options) => {
      options.onEvent(
        createStreamEvent({
          sequence: 1,
          type: 'message.completed',
          payload: { content: 'Продолжаю диалог' },
        }),
      )
    })

    const user = userEvent.setup()
    const view = render(
      <MainAgentApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-42' }}
      />,
    )

    expect(await screen.findByText('Здравствуйте')).toBeInTheDocument()

    view.rerender(<MainAgentApp params={{ agentId: 'agent-main' }} />)

    expect(screen.getByText('Здравствуйте')).toBeInTheDocument()
    expect(screen.getByText('Отлично')).toBeInTheDocument()

    await sendMessage(user, 'Продолжаем открытый диалог')
    await screen.findByText('Продолжаю диалог')

    expect(mockedStream.mock.calls[0]?.[0]).toMatchObject({
      agentId: 'agent-main',
      message: 'Продолжаем открытый диалог',
      sessionId: 'dialog-42',
    })
  })

  it('открывает первого агента и шлёт запрос с его идентификатором', async () => {
    let emit: ((event: AgentActivityEvent) => void) | undefined
    let resolveStream: (() => void) | undefined

    mockedStream.mockImplementation((_request, options) => {
      emit = options.onEvent

      return new Promise<void>((resolve) => {
        resolveStream = resolve
      })
    })

    const user = userEvent.setup()
    render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    await sendMessage(user, 'Проверь проект')

    expect(screen.getByText('Проверь проект')).toBeInTheDocument()
    expect(screen.getByText('Агент отвечает…')).toBeInTheDocument()

    act(() => {
      emit?.(
        createStreamEvent({
          sequence: 1,
          type: 'item.delta',
          turnId: 'turn-1',
          itemId: 'msg-1',
          payload: { text: 'Го' },
        }),
      )
      emit?.(
        createStreamEvent({
          sequence: 2,
          type: 'item.delta',
          turnId: 'turn-1',
          itemId: 'msg-1',
          payload: { text: 'тово' },
        }),
      )
    })

    expect(screen.getByText('Готово')).toBeInTheDocument()

    act(() => {
      emit?.(
        createStreamEvent({
          sequence: 3,
          type: 'message.completed',
          payload: { content: 'Готово' },
        }),
      )
      resolveStream?.()
    })

    await waitFor(() => {
      expect(screen.queryByText('Агент отвечает…')).not.toBeInTheDocument()
    })

    expect(mockedStream).toHaveBeenCalledTimes(1)
    expect(mockedStream.mock.calls[0]?.[0]).toMatchObject({
      agentId: 'agent-main',
      message: 'Проверь проект',
    })
  })

  it('выводит ответ агента как Markdown', async () => {
    const answer = '## Итог\n\n- **Готово** и `код`'

    mockedStream.mockImplementation(async (_request, options) => {
      options.onEvent(
        createStreamEvent({
          sequence: 1,
          type: 'item.delta',
          turnId: 'turn-1',
          itemId: 'msg-1',
          payload: { text: '## Итог\n\n' },
        }),
      )
      options.onEvent(
        createStreamEvent({
          sequence: 2,
          type: 'item.delta',
          turnId: 'turn-1',
          itemId: 'msg-1',
          payload: { text: '- **Готово** и `код`' },
        }),
      )
      options.onEvent(
        createStreamEvent({
          sequence: 3,
          type: 'message.completed',
          payload: { content: answer },
        }),
      )
    })

    const user = userEvent.setup()
    render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    await sendMessage(user, 'Что сделано?')

    expect(
      await screen.findByRole('heading', { name: 'Итог' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Готово').tagName).toBe('STRONG')
    expect(screen.getByText('код').tagName).toBe('CODE')
  })

  it('продолжает тред через sessionId из предыдущего ответа', async () => {
    mockedStream
      .mockImplementationOnce(async (_request, options) => {
        options.onEvent(
          createStreamEvent({
            sequence: 1,
            type: 'session.changed',
            payload: { sessionId: 'session-42' },
          }),
        )
        options.onEvent(
          createStreamEvent({
            sequence: 2,
            type: 'message.completed',
            payload: { content: 'Первый ответ', sessionId: 'session-42' },
          }),
        )
      })
      .mockImplementationOnce(async (_request, options) => {
        options.onEvent(
          createStreamEvent({
            sequence: 3,
            type: 'message.completed',
            payload: { content: 'Второй ответ', sessionId: 'session-42' },
          }),
        )
      })

    const user = userEvent.setup()
    render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    await sendMessage(user, 'Первое сообщение')
    await screen.findByText('Первый ответ')
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Остановить' }),
      ).not.toBeInTheDocument()
    })

    await sendMessage(user, 'Второе сообщение')

    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(2)
    })

    const firstRequest = mockedStream.mock.calls[0]?.[0]
    const secondRequest = mockedStream.mock.calls[1]?.[0]

    expect(firstRequest?.sessionId).toBeUndefined()
    expect(secondRequest).toMatchObject({
      agentId: 'agent-main',
      message: 'Второе сообщение',
      sessionId: 'session-42',
    })
  })

  it('держит sessionId в памяти окна и не пишет его в localStorage', async () => {
    mockedStream
      .mockImplementationOnce(async (_request, options) => {
        options.onEvent(
          createStreamEvent({
            sequence: 1,
            type: 'session.changed',
            payload: { sessionId: 'session-99' },
          }),
        )
        options.onEvent(
          createStreamEvent({
            sequence: 2,
            type: 'message.completed',
            payload: { content: 'Первый ответ', sessionId: 'session-99' },
          }),
        )
      })
      .mockImplementation(async (_request, options) => {
        options.onEvent(
          createStreamEvent({
            sequence: 3,
            type: 'message.completed',
            payload: { content: 'Ответ в новом окне' },
          }),
        )
      })

    const user = userEvent.setup()
    const view = render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    await sendMessage(user, 'Первое сообщение')
    await screen.findByText('Первый ответ')
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Остановить' }),
      ).not.toBeInTheDocument()
    })
    expect(window.localStorage.length).toBe(0)

    view.unmount()

    render(<MainAgentApp />)
    await screen.findByText('Первый агент')
    await sendMessage(user, 'Сообщение в новом окне')
    await screen.findByText('Ответ в новом окне')

    const reloadedRequest = mockedStream.mock.calls[1]?.[0]

    expect(reloadedRequest).toMatchObject({
      agentId: 'agent-main',
      message: 'Сообщение в новом окне',
    })
    expect(reloadedRequest?.sessionId).toBeUndefined()
    expect(window.localStorage.length).toBe(0)
  })

  it('показывает ошибку адаптера из события message.failed', async () => {
    mockedStream.mockImplementation(async (_request, options) => {
      options.onEvent(
        createStreamEvent({
          sequence: 1,
          type: 'message.accepted',
          payload: { text: 'Привет' },
        }),
      )
      options.onEvent(
        createStreamEvent({
          sequence: 2,
          type: 'message.failed',
          payload: { code: 'adapter_error', message: 'Codex не запущен' },
        }),
      )
    })

    const user = userEvent.setup()
    render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    await sendMessage(user, 'Привет')

    const alert = await screen.findByRole('alert')

    expect(alert).toHaveTextContent('adapter_error')
    expect(alert).toHaveTextContent('Codex не запущен')
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Остановить' }),
      ).not.toBeInTheDocument()
    })
  })

  it('отправляет отдельную команду отмены, не закрывая поток для сервера', async () => {
    let emit: ((event: AgentActivityEvent) => void) | undefined
    let resolveStream: (() => void) | undefined

    mockedStream.mockImplementation((_request, options) => {
      emit = options.onEvent
      return new Promise<void>((resolve) => {
        resolveStream = resolve
      })
    })
    mockedCancel.mockImplementation(async () => {
      emit?.(
        createStreamEvent({
          sequence: 2,
          type: 'message.failed',
          payload: { code: 'cancelled', message: 'Выполнение отменено' },
        }),
      )
      resolveStream?.()
      return 'cancelled'
    })

    const user = userEvent.setup()
    render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    await sendMessage(user, 'Долгий запрос')
    await user.click(screen.getByRole('button', { name: 'Остановить' }))

    await waitFor(() => {
      expect(mockedCancel).toHaveBeenCalledWith(
        mockedStream.mock.calls[0]?.[0].clientRequestId,
      )
    })
    expect(
      await screen.findByText('Выполнение остановлено.'),
    ).toBeInTheDocument()
    expect(mockedStream.mock.calls[0]?.[1].signal?.aborted).toBe(false)
  })

  it('не отменяет серверный вызов при размонтировании окна', async () => {
    let abortStream: AbortSignal | undefined
    mockedStream.mockImplementation((_request, options) => {
      abortStream = options.signal
      return new Promise<void>(() => undefined)
    })

    const user = userEvent.setup()
    const view = render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    await sendMessage(user, 'Долгий запрос')
    view.unmount()

    expect(abortStream?.aborted).toBe(true)
    expect(mockedCancel).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(0)
  })

  it('показывает ошибку загрузки агентов и повторяет запрос', async () => {
    mockedFetchAgents
      .mockRejectedValueOnce(new Error('Сервер недоступен'))
      .mockResolvedValueOnce([mainAgent])

    const user = userEvent.setup()
    render(<MainAgentApp />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Сервер недоступен',
    )

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByText('Первый агент')).toBeInTheDocument()
  })

  it('открывает конкретного агента по параметру agentId', async () => {
    mockedFetchAgents.mockResolvedValue([mainAgent, localAgent])
    mockedStream.mockImplementation(async () => undefined)

    const user = userEvent.setup()
    render(<MainAgentApp params={{ agentId: 'agent-local' }} />)
    await screen.findByText('Локальный агент')

    await sendMessage(user, 'Привет локальному')

    expect(mockedStream.mock.calls[0]?.[0]).toMatchObject({
      agentId: 'agent-local',
    })
  })

  it('сообщает, что запрошенный агент не настроен', async () => {
    mockedFetchAgents.mockResolvedValue([mainAgent])

    render(<MainAgentApp params={{ agentId: 'missing-agent' }} />)

    expect(await screen.findByText('Агент не настроен')).toBeInTheDocument()
    expect(screen.getByText(/missing-agent/)).toBeInTheDocument()
  })

  it('показывает простой онбординг, запоминает отказ и открывает расширенный мастер', async () => {
    mockedFetchAgents.mockResolvedValue([])
    mockedCreateAgent.mockResolvedValue(mainAgent)
    mockedStream.mockImplementation(async () => undefined)

    const user = userEvent.setup()
    const view = render(<MainAgentApp />)

    expect(
      await screen.findByText('Ни один агент ещё не настроен'),
    ).toBeInTheDocument()
    expect(screen.getByText(/Создать агента\?/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Не сейчас' }))

    expect(window.localStorage.getItem(ONBOARDING_DISMISSED_STORAGE_KEY)).toBe(
      'true',
    )
    expect(screen.getByText(/Создайте агента/)).toBeInTheDocument()

    view.unmount()
    render(<MainAgentApp />)

    expect(
      await screen.findByText('Ни один агент ещё не настроен'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Да, создать' }),
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Расширенные настройки' }),
    )

    expect(await screen.findByText('Настройка агента')).toBeInTheDocument()
    expect(screen.getByLabelText('Имя агента')).toHaveValue('ИИ-Агент')

    await user.click(screen.getByRole('button', { name: 'Далее' }))
    expect(await screen.findByText('Выберите конфигурацию')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    await user.click(screen.getByRole('button', { name: 'Создать агента' }))

    await waitFor(() => {
      expect(mockedCreateAgent).toHaveBeenCalledWith({
        name: 'ИИ-Агент',
        configId: 'config-main',
        settings: {},
      })
    })
    expect(await screen.findByText('Первый агент')).toBeInTheDocument()
  })

  it('создаёт агента из онбординга с изменённой главной настройкой', async () => {
    mockedFetchAgents.mockResolvedValue([])
    mockedCreateAgent.mockResolvedValue(mainAgent)
    mockedFetchSchema.mockResolvedValue({
      ...configSchema,
      groups: [
        ...configSchema.groups,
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
    })

    const user = userEvent.setup()
    render(<MainAgentApp />)

    expect(
      await screen.findByText('Ни один агент ещё не настроен'),
    ).toBeInTheDocument()

    const shell = await screen.findByLabelText('Командная оболочка')
    expect(shell).toBeChecked()
    await user.click(shell)
    await user.click(screen.getByRole('button', { name: 'Да, создать' }))

    await waitFor(() => {
      expect(mockedCreateAgent).toHaveBeenCalledWith({
        name: 'ИИ-Агент',
        configId: 'config-main',
        settings: { features: { shell_tool: false } },
      })
    })
  })

  it('создаёт агента с готовой конфигурацией кнопкой «Да, создать»', async () => {
    mockedFetchAgents.mockResolvedValue([])
    mockedFetchConfigs.mockResolvedValue([])
    mockedCreateConfig.mockResolvedValue(mainConfig)
    mockedCreateAgent.mockResolvedValue(mainAgent)

    const user = userEvent.setup()
    render(<MainAgentApp />)

    expect(
      await screen.findByText('Ни один агент ещё не настроен'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Да, создать' }))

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
        configId: 'config-main',
      })
    })
    expect(await screen.findByText('Первый агент')).toBeInTheDocument()
  })

  it('показывает контекст диалога и расход хода по событиям token.usage', async () => {
    let emit: ((event: AgentActivityEvent) => void) | undefined
    let resolveStream: (() => void) | undefined

    mockedStream.mockImplementation((_request, options) => {
      emit = options.onEvent
      return new Promise<void>((resolve) => {
        resolveStream = resolve
      })
    })

    const user = userEvent.setup()
    render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    await sendMessage(user, 'Сколько токенов?')

    expect(screen.queryByText('Контекст')).not.toBeInTheDocument()
    expect(screen.queryByText('Расход хода')).not.toBeInTheDocument()

    act(() => {
      emit?.(
        createStreamEvent({
          sequence: 1,
          type: 'token.usage',
          turnId: 'turn-1',
          payload: {
            turn: {
              inputTokens: 27_600,
              cachedInputTokens: 26_500,
              cacheWriteInputTokens: 0,
              outputTokens: 296,
              reasoningOutputTokens: 160,
              totalTokens: 27_896,
            },
            step: {
              inputTokens: 27_600,
              cachedInputTokens: 26_500,
              outputTokens: 296,
              totalTokens: 27_896,
            },
            context: { tokens: 27_600, window: 122_000, estimated: false },
          },
        }),
      )
    })

    expect(
      await screen.findByText('27,6 тыс. / 122 тыс. (23%)'),
    ).toBeInTheDocument()
    expect(screen.getByText('27,6 тыс. / 26,5 тыс. / 296')).toBeInTheDocument()

    await user.hover(screen.getByText('27,6 тыс. / 26,5 тыс. / 296'))

    const tooltip = screen.getByRole('tooltip')

    expect(tooltip).toHaveTextContent('27 896')
    expect(tooltip).toHaveTextContent('160')
    expect(tooltip).toHaveTextContent('вход включает кеш; кеш — из них')

    await user.unhover(screen.getByText('27,6 тыс. / 26,5 тыс. / 296'))

    act(() => {
      emit?.(
        createStreamEvent({
          sequence: 2,
          type: 'token.usage',
          turnId: 'turn-1',
          payload: {
            turn: {
              inputTokens: 31_000,
              cachedInputTokens: 27_000,
              outputTokens: 620,
              totalTokens: 31_620,
            },
            context: { tokens: 31_000, window: 122_000, estimated: false },
          },
        }),
      )
    })

    expect(screen.getByText('31 тыс. / 122 тыс. (25%)')).toBeInTheDocument()
    expect(screen.getByText('31 тыс. / 27 тыс. / 620')).toBeInTheDocument()

    const storedValues = Array.from(
      { length: window.localStorage.length },
      (_, index) =>
        window.localStorage.getItem(window.localStorage.key(index) ?? '') ?? '',
    ).join(' ')

    expect(storedValues).not.toContain('inputTokens')
    expect(window.sessionStorage.length).toBe(0)

    act(() => {
      emit?.(
        createStreamEvent({
          sequence: 3,
          type: 'message.completed',
          payload: { content: 'Готово' },
        }),
      )
      resolveStream?.()
    })
  })

  it('не показывает блоки расхода при битом событии token.usage', async () => {
    mockedStream.mockImplementation(async (_request, options) => {
      options.onEvent(
        createStreamEvent({
          sequence: 1,
          type: 'token.usage',
          turnId: 'turn-1',
          payload: {
            turn: { inputTokens: -1 },
            context: { tokens: 100, window: null, estimated: false },
          },
        }),
      )
      options.onEvent(
        createStreamEvent({
          sequence: 2,
          type: 'message.completed',
          payload: { content: 'Готово' },
        }),
      )
    })

    const user = userEvent.setup()
    render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    await sendMessage(user, 'Привет')
    await screen.findByText('Готово')

    expect(screen.queryByText('Контекст')).not.toBeInTheDocument()
    expect(screen.queryByText('Расход хода')).not.toBeInTheDocument()
  })

  it('включает отладку запросов для ходов, пока включена галочка', async () => {
    mockedStream.mockImplementation(async (_request, options) => {
      options.onEvent(
        createStreamEvent({
          sequence: 1,
          type: 'message.completed',
          payload: { content: 'Готово', sessionId: 'dialog-42' },
        }),
      )
    })

    const user = userEvent.setup()
    render(
      <MainAgentApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-42' }}
      />,
    )

    await screen.findByText('Здравствуйте')

    const checkbox = screen.getByRole('checkbox', {
      name: 'Отладка запросов',
    })

    expect(checkbox).not.toBeChecked()

    await user.click(checkbox)

    expect(checkbox).toBeChecked()

    await sendMessage(user, 'Первый запрос')
    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(1)
    })
    expect(mockedStream.mock.calls[0]?.[0]).toMatchObject({
      message: 'Первый запрос',
      debugRequests: true,
    })

    await screen.findByText('Готово')
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Остановить' }),
      ).not.toBeInTheDocument()
    })

    await user.click(checkbox)

    expect(checkbox).not.toBeChecked()

    await sendMessage(user, 'Второй запрос')
    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(2)
    })
    expect(mockedStream.mock.calls[1]?.[0]).toMatchObject({
      message: 'Второй запрос',
      debugRequests: false,
    })
  })

  it('сбрасывает отладку запросов при новом диалоге и смене агента', async () => {
    mockedFetchAgents.mockResolvedValue([mainAgent, localAgent])

    const user = userEvent.setup()
    const view = render(
      <MainAgentApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-42' }}
      />,
    )

    await screen.findByText('Здравствуйте')
    await user.click(screen.getByRole('checkbox', { name: 'Отладка запросов' }))
    expect(
      screen.getByRole('checkbox', { name: 'Отладка запросов' }),
    ).toBeChecked()

    view.rerender(
      <MainAgentApp
        params={{ agentId: 'agent-main', newDialogId: 'new-dialog-1' }}
      />,
    )

    await waitFor(() => {
      expect(
        screen.getByRole('checkbox', { name: 'Отладка запросов' }),
      ).not.toBeChecked()
    })

    await user.click(screen.getByRole('checkbox', { name: 'Отладка запросов' }))
    expect(
      screen.getByRole('checkbox', { name: 'Отладка запросов' }),
    ).toBeChecked()

    view.rerender(<MainAgentApp params={{ agentId: 'agent-local' }} />)

    await screen.findByText('Локальный агент')
    await waitFor(() => {
      expect(
        screen.getByRole('checkbox', { name: 'Отладка запросов' }),
      ).not.toBeChecked()
    })
  })

  it('передаёт локальный флаг отладки с первым сообщением нового диалога', async () => {
    mockedStream.mockImplementation(async (_request, options) => {
      options.onEvent(
        createStreamEvent({
          sequence: 1,
          type: 'message.completed',
          payload: { content: 'Готово', sessionId: 'dialog-new' },
        }),
      )
    })

    const user = userEvent.setup()
    render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    const checkbox = screen.getByRole('checkbox', {
      name: 'Отладка запросов',
    })

    expect(checkbox).not.toBeChecked()

    await user.click(checkbox)

    expect(checkbox).toBeChecked()

    await sendMessage(user, 'Первый запрос')
    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(1)
    })
    expect(mockedStream.mock.calls[0]?.[0]).toMatchObject({
      message: 'Первый запрос',
      debugRequests: true,
    })

    await screen.findByText('Готово')
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Остановить' }),
      ).not.toBeInTheDocument()
    })

    expect(
      screen.getByRole('checkbox', { name: 'Отладка запросов' }),
    ).toBeChecked()

    await user.click(screen.getByRole('checkbox', { name: 'Отладка запросов' }))
    await sendMessage(user, 'Второй запрос')
    await waitFor(() => {
      expect(mockedStream).toHaveBeenCalledTimes(2)
    })
    expect(mockedStream.mock.calls[1]?.[0]).toMatchObject({
      message: 'Второй запрос',
      debugRequests: false,
      sessionId: 'dialog-new',
    })
  })

  it('показывает подсказку об отладке запросов с пояснением о локальном состоянии', async () => {
    const user = userEvent.setup()
    render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    await user.click(
      screen.getByRole('button', { name: 'Подсказка об отладке запросов' }),
    )

    const help = screen.getByRole('dialog', {
      name: 'Подсказка об отладке запросов',
    })

    expect(help).toHaveTextContent('пока включена галочка')
    expect(help).toHaveTextContent('Состояние не сохраняется')
    expect(help).toHaveTextContent('<CODEX_HOME агента>/rollout-traces')

    await user.keyboard('{Escape}')

    expect(
      screen.queryByRole('dialog', { name: 'Подсказка об отладке запросов' }),
    ).not.toBeInTheDocument()
  })

  it('открывает окно «Запросы к модели» для открытого диалога', async () => {
    const openSystemApp = vi.fn(
      (event: Event) => (event as CustomEvent<OpenSystemAppEventDetail>).detail,
    )

    window.addEventListener(OPEN_SYSTEM_APP_EVENT, openSystemApp)
    const user = userEvent.setup()
    render(
      <MainAgentApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-42' }}
      />,
    )
    await screen.findByText('Здравствуйте')

    await user.click(screen.getByRole('button', { name: 'Запрос к модели' }))

    expect(openSystemApp).toHaveBeenCalledTimes(1)
    expect(openSystemApp.mock.results[0]?.value).toEqual({
      appId: 'model-requests',
      params: { agentId: 'agent-main', sessionId: 'dialog-42' },
    })
    window.removeEventListener(OPEN_SYSTEM_APP_EVENT, openSystemApp)
  })

  it('открывает окно «Запросы к модели» для нового диалога без sessionId', async () => {
    const openSystemApp = vi.fn(
      (event: Event) => (event as CustomEvent<OpenSystemAppEventDetail>).detail,
    )

    window.addEventListener(OPEN_SYSTEM_APP_EVENT, openSystemApp)
    const user = userEvent.setup()
    render(<MainAgentApp />)
    await screen.findByText('Первый агент')

    await user.click(screen.getByRole('button', { name: 'Запрос к модели' }))

    expect(openSystemApp).toHaveBeenCalledTimes(1)
    expect(openSystemApp.mock.results[0]?.value).toEqual({
      appId: 'model-requests',
      params: { agentId: 'agent-main' },
    })
    window.removeEventListener(OPEN_SYSTEM_APP_EVENT, openSystemApp)
  })
})
