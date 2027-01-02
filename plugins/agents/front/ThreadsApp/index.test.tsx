import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  OPEN_SYSTEM_APP_EVENT,
  type OpenSystemAppEventDetail,
} from '@local-ai/plugin-contracts/front'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchAgentDialogs, fetchAgents } from '../api/agents'
import type { AgentDialogSummary, AgentSummary } from '../api/contracts'
import { ThreadsApp } from '.'

vi.mock('../api/agents', () => ({
  AGENT_DIALOGS_PAGE_LIMIT: 50,
  fetchAgents: vi.fn(),
  fetchAgentDialogs: vi.fn(),
}))

const mockedFetchAgents = vi.mocked(fetchAgents)
const mockedFetchAgentDialogs = vi.mocked(fetchAgentDialogs)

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

const freshThread: AgentDialogSummary = {
  id: 'thread-fresh',
  agentId: 'agent-main',
  title: 'Настройка плагинов ядра',
  preview: 'Проверь сборку и расскажи об ошибках',
  createdAt: '2026-12-20T10:00:00',
  updatedAt: '2026-12-28T09:00:00',
  tokensUsed: 18400,
}

const oldThread: AgentDialogSummary = {
  id: 'thread-old',
  agentId: 'agent-local',
  title: null,
  preview: 'Обсудили релиз и дальнейшие шаги',
  createdAt: '2026-12-18T10:00:00',
  updatedAt: '2026-12-19T12:30:00',
  tokensUsed: 640,
}

/** Собирает страницу из указанного числа тредов разных агентов. */
const makeThreads = (count: number, from = 0): readonly AgentDialogSummary[] =>
  Array.from({ length: count }, (_, index) => ({
    ...freshThread,
    id: `thread-${from + index}`,
    title: `Тред ${from + index}`,
    agentId: index % 2 === 0 ? 'agent-main' : 'agent-local',
  }))

describe('ThreadsApp', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockedFetchAgents.mockResolvedValue([mainAgent, localAgent])
    mockedFetchAgentDialogs.mockResolvedValue([freshThread, oldThread])
  })

  /** Подписывается на открытие системных окон и возвращает наблюдатель событий. */
  const listenOpenSystemApp = (): {
    readonly calls: () => readonly OpenSystemAppEventDetail[]
    readonly stop: () => void
  } => {
    const details: OpenSystemAppEventDetail[] = []
    const listener = vi.fn((event: Event) => {
      details.push((event as CustomEvent<OpenSystemAppEventDetail>).detail)
    })

    window.addEventListener(OPEN_SYSTEM_APP_EVENT, listener)

    return {
      calls: () => details,
      stop: () => window.removeEventListener(OPEN_SYSTEM_APP_EVENT, listener),
    }
  }

  it('по умолчанию показывает общую ленту тредов с явной сортировкой и пагинацией', async () => {
    const events = listenOpenSystemApp()
    const user = userEvent.setup()

    render(<ThreadsApp />)

    const list = await screen.findByRole('list', { name: 'Треды' })

    expect(mockedFetchAgentDialogs).toHaveBeenCalledWith(
      undefined,
      { field: 'UPDATED_AT', direction: 'DESC' },
      { limit: 50, offset: 0 },
    )
    expect(
      within(list).getByText('Настройка плагинов ядра'),
    ).toBeInTheDocument()
    expect(within(list).getByText('Первый агент')).toBeInTheDocument()
    expect(within(list).getByText('Локальный агент')).toBeInTheDocument()
    expect(within(list).getByText('Токены: 18 400')).toBeInTheDocument()
    expect(
      within(list).getByText('Обновлён: 28.12.2026, 09:00'),
    ).toBeInTheDocument()
    expect(
      within(list).getByText('Создан: 20.12.2026, 10:00'),
    ).toBeInTheDocument()

    await user.click(
      within(list).getByRole('button', {
        name: 'Проверь сборку и расскажи об ошибках',
      }),
    )

    expect(events.calls()).toEqual([
      {
        appId: 'main-agent',
        params: { agentId: 'agent-main', sessionId: 'thread-fresh' },
      },
    ])

    await user.click(
      within(list).getByRole('button', {
        name: 'Обсудили релиз и дальнейшие шаги',
      }),
    )

    expect(events.calls()[1]).toEqual({
      appId: 'main-agent',
      params: { agentId: 'agent-local', sessionId: 'thread-old' },
    })
    events.stop()
  })

  it('меняет сортировку и запрашивает треды новым значением sort с offset 0', async () => {
    const user = userEvent.setup()

    render(<ThreadsApp />)

    await screen.findByRole('list', { name: 'Треды' })

    await user.click(screen.getByRole('button', { name: 'Токены' }))

    await waitFor(() => {
      expect(mockedFetchAgentDialogs).toHaveBeenLastCalledWith(
        undefined,
        { field: 'TOKENS_USED', direction: 'DESC' },
        { limit: 50, offset: 0 },
      )
    })

    await user.click(screen.getByRole('button', { name: 'По возрастанию' }))

    await waitFor(() => {
      expect(mockedFetchAgentDialogs).toHaveBeenLastCalledWith(
        undefined,
        { field: 'TOKENS_USED', direction: 'ASC' },
        { limit: 50, offset: 0 },
      )
    })
    expect(mockedFetchAgentDialogs).toHaveBeenCalledTimes(3)
  })

  it('игнорирует устаревший ответ при смене сортировки', async () => {
    let resolveFirst: (threads: readonly AgentDialogSummary[]) => void = () =>
      undefined

    const namedThread: AgentDialogSummary = {
      ...freshThread,
      id: 'thread-named',
      title: 'Тред по названию',
    }

    mockedFetchAgentDialogs
      .mockImplementationOnce(
        () =>
          new Promise<readonly AgentDialogSummary[]>((resolve) => {
            resolveFirst = resolve
          }),
      )
      .mockResolvedValueOnce([namedThread])

    const user = userEvent.setup()

    render(<ThreadsApp />)

    expect(await screen.findByText('Загрузка тредов…')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Название' }))

    expect(await screen.findByText('Тред по названию')).toBeInTheDocument()

    resolveFirst([oldThread])

    await waitFor(() => {
      expect(
        screen.queryByText('Обсудили релиз и дальнейшие шаги'),
      ).not.toBeInTheDocument()
    })
  })

  it('фильтрует ленту по агенту и сбрасывает фильтр на «Все агенты»', async () => {
    const user = userEvent.setup()

    render(<ThreadsApp />)

    await screen.findByRole('list', { name: 'Треды' })

    await user.click(screen.getByRole('combobox', { name: 'Агент' }))
    await user.click(screen.getByRole('option', { name: /Локальный агент/ }))

    await waitFor(() => {
      expect(mockedFetchAgentDialogs).toHaveBeenLastCalledWith(
        'agent-local',
        { field: 'UPDATED_AT', direction: 'DESC' },
        { limit: 50, offset: 0 },
      )
    })
    expect(
      await screen.findByRole('list', { name: 'Треды агента' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('combobox', { name: 'Агент' }))
    await user.click(screen.getByRole('option', { name: 'Все агенты' }))

    await waitFor(() => {
      expect(mockedFetchAgentDialogs).toHaveBeenLastCalledWith(
        undefined,
        { field: 'UPDATED_AT', direction: 'DESC' },
        { limit: 50, offset: 0 },
      )
    })
  })

  it('открывает треды агента из параметра окна', async () => {
    render(<ThreadsApp params={{ agentId: 'agent-local' }} />)

    await screen.findByRole('list', { name: 'Треды агента' })

    expect(mockedFetchAgentDialogs).toHaveBeenCalledWith(
      'agent-local',
      { field: 'UPDATED_AT', direction: 'DESC' },
      { limit: 50, offset: 0 },
    )
  })

  it('догружает следующую страницу по кнопке «Показать ещё» и скрывает её в конце', async () => {
    mockedFetchAgentDialogs
      .mockResolvedValueOnce(makeThreads(50))
      .mockResolvedValueOnce(makeThreads(1, 50))
    const user = userEvent.setup()

    render(<ThreadsApp />)

    const list = await screen.findByRole('list', { name: 'Треды' })

    expect(within(list).getAllByRole('listitem')).toHaveLength(50)

    await user.click(screen.getByRole('button', { name: 'Показать ещё' }))

    await waitFor(() => {
      expect(mockedFetchAgentDialogs).toHaveBeenLastCalledWith(
        undefined,
        { field: 'UPDATED_AT', direction: 'DESC' },
        { limit: 50, offset: 50 },
      )
    })
    expect(await within(list).findByText('Тред 50')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Показать ещё' }),
    ).not.toBeInTheDocument()
  })

  it('сбрасывает offset при смене сортировки после догруженной страницы', async () => {
    mockedFetchAgentDialogs
      .mockResolvedValueOnce(makeThreads(50))
      .mockResolvedValueOnce(makeThreads(1, 50))
    const user = userEvent.setup()

    render(<ThreadsApp />)

    await screen.findByRole('list', { name: 'Треды' })
    await user.click(screen.getByRole('button', { name: 'Показать ещё' }))
    await screen.findByText('Тред 50')

    await user.click(screen.getByRole('button', { name: 'Токены' }))

    await waitFor(() => {
      expect(mockedFetchAgentDialogs).toHaveBeenLastCalledWith(
        undefined,
        { field: 'TOKENS_USED', direction: 'DESC' },
        { limit: 50, offset: 0 },
      )
    })
  })

  it('показывает пустое состояние общей ленты', async () => {
    mockedFetchAgentDialogs.mockResolvedValueOnce([])

    render(<ThreadsApp />)

    expect(await screen.findByText('Тредов пока нет.')).toBeInTheDocument()
  })

  it('показывает пустое состояние, когда агентов ещё нет', async () => {
    mockedFetchAgents.mockResolvedValueOnce([])

    render(<ThreadsApp />)

    expect(
      await screen.findByText('Ни один агент ещё не настроен.'),
    ).toBeInTheDocument()
  })

  it('показывает ошибку тредов и повторяет запрос по кнопке', async () => {
    mockedFetchAgentDialogs
      .mockRejectedValueOnce(new Error('Codex недоступен'))
      .mockResolvedValueOnce([freshThread, oldThread])
    const user = userEvent.setup()

    render(<ThreadsApp />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Codex недоступен',
    )

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(
      await screen.findByRole('list', { name: 'Треды' }),
    ).toBeInTheDocument()
    expect(mockedFetchAgentDialogs).toHaveBeenCalledTimes(2)
    expect(mockedFetchAgentDialogs).toHaveBeenLastCalledWith(
      undefined,
      { field: 'UPDATED_AT', direction: 'DESC' },
      { limit: 50, offset: 0 },
    )
  })

  it('показывает ошибку списка агентов и повторяет загрузку', async () => {
    mockedFetchAgents
      .mockRejectedValueOnce(new Error('Ядро недоступно'))
      .mockResolvedValueOnce([mainAgent, localAgent])
    const user = userEvent.setup()

    render(<ThreadsApp />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ядро недоступно',
    )

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(
      await screen.findByRole('list', { name: 'Треды' }),
    ).toBeInTheDocument()
    expect(mockedFetchAgents).toHaveBeenCalledTimes(2)
  })
})
