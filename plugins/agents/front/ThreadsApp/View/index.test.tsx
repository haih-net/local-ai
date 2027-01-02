import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { AgentDialogSummary, AgentSummary } from '../../api/contracts'
import type { ThreadsAppViewProps } from './interfaces'
import { ThreadsAppView } from '.'

const agents: readonly AgentSummary[] = [
  {
    id: 'agent-main',
    name: 'Первый агент',
    configId: 'config-main',
    configName: 'Основная конфигурация',
    settings: {},
    createdAt: '2026-12-26T10:00:00.000Z',
    updatedAt: '2026-12-26T10:00:00.000Z',
  },
  {
    id: 'agent-local',
    name: 'Локальный агент',
    configId: 'config-local',
    configName: 'Локальная конфигурация',
    settings: {},
    createdAt: '2026-12-27T10:00:00.000Z',
    updatedAt: '2026-12-27T10:00:00.000Z',
  },
]

const threads: readonly AgentDialogSummary[] = [
  {
    id: 'thread-fresh',
    agentId: 'agent-main',
    title: 'Настройка плагинов ядра',
    preview: 'Проверь сборку и расскажи об ошибках',
    createdAt: '2026-12-20T10:00:00',
    updatedAt: '2026-12-28T09:00:00',
    tokensUsed: 18400,
  },
  {
    id: 'thread-old',
    agentId: 'agent-local',
    title: null,
    preview: 'Обсудили релиз и дальнейшие шаги',
    createdAt: '2026-12-18T10:00:00',
    updatedAt: '2026-12-19T12:30:00',
    tokensUsed: 640,
  },
]

/** Собирает обработчики представления и отрисовывает окно с переданными пропсами. */
const renderView = (
  overrides: Partial<ThreadsAppViewProps> = {},
): {
  readonly onOpenThread: ReturnType<typeof vi.fn>
  readonly onChangeField: ReturnType<typeof vi.fn>
  readonly onChangeDirection: ReturnType<typeof vi.fn>
  readonly onSelectAgent: ReturnType<typeof vi.fn>
  readonly onRetryThreads: ReturnType<typeof vi.fn>
  readonly onRetryAgents: ReturnType<typeof vi.fn>
  readonly onLoadMore: ReturnType<typeof vi.fn>
} => {
  const handlers = {
    onOpenThread: vi.fn(),
    onChangeField: vi.fn(),
    onChangeDirection: vi.fn(),
    onSelectAgent: vi.fn(),
    onRetryThreads: vi.fn(),
    onRetryAgents: vi.fn(),
    onLoadMore: vi.fn(),
  }

  render(
    <ThreadsAppView
      agentsState={{ status: 'ready', agents }}
      sort={{ field: 'UPDATED_AT', direction: 'DESC' }}
      threadsState={{
        status: 'ready',
        threads,
        hasMore: false,
        isLoadingMore: false,
      }}
      {...handlers}
      {...overrides}
    />,
  )

  return handlers
}

describe('ThreadsAppView', () => {
  it('показывает общую ленту тредов с именами агентов из строк и открывает тред по клику', async () => {
    const { onOpenThread } = renderView()
    const user = userEvent.setup()

    const list = screen.getByRole('list', { name: 'Треды' })

    expect(
      within(list).getByText('Настройка плагинов ядра'),
    ).toBeInTheDocument()
    expect(
      within(list).getByText('Проверь сборку и расскажи об ошибках'),
    ).toBeInTheDocument()
    expect(within(list).getByText('Первый агент')).toBeInTheDocument()
    expect(within(list).getByText('Локальный агент')).toBeInTheDocument()
    expect(within(list).getByText('Токены: 18 400')).toBeInTheDocument()
    expect(
      within(list).getByText('Обновлён: 28.12.2026, 09:00'),
    ).toBeInTheDocument()

    await user.click(
      within(list).getByRole('button', {
        name: 'Проверь сборку и расскажи об ошибках',
      }),
    )

    expect(onOpenThread).toHaveBeenCalledWith('agent-main', 'thread-fresh')

    await user.click(
      within(list).getByRole('button', {
        name: 'Обсудили релиз и дальнейшие шаги',
      }),
    )

    expect(onOpenThread).toHaveBeenCalledWith('agent-local', 'thread-old')
  })

  it('показывает треды выбранного агента-фильтра', () => {
    renderView({ selectedAgentId: 'agent-main' })

    expect(
      screen.getByRole('list', { name: 'Треды агента' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Агент' })).toHaveValue(
      'Первый агент',
    )
  })

  it('показывает кнопку «Показать ещё» и догружает следующую страницу', async () => {
    const { onLoadMore } = renderView({
      threadsState: {
        status: 'ready',
        threads,
        hasMore: true,
        isLoadingMore: false,
      },
    })

    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Показать ещё' }))

    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })

  it('показывает загрузку следующей страницы и блокирует кнопку', () => {
    renderView({
      threadsState: {
        status: 'ready',
        threads,
        hasMore: true,
        isLoadingMore: true,
      },
    })

    expect(screen.getByRole('button', { name: 'Загрузка…' })).toBeDisabled()
  })

  it('показывает ошибку догрузки и повторяет её по кнопке', async () => {
    const { onLoadMore } = renderView({
      threadsState: {
        status: 'ready',
        threads,
        hasMore: true,
        isLoadingMore: false,
        loadMoreError: 'Codex недоступен',
      },
    })

    const user = userEvent.setup()

    expect(screen.getByRole('alert')).toHaveTextContent('Codex недоступен')
    expect(
      screen.queryByRole('button', { name: 'Показать ещё' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })

  it('показывает загрузку тредов', () => {
    renderView({ threadsState: { status: 'loading' } })

    expect(screen.getByText('Загрузка тредов…')).toBeInTheDocument()
  })

  it('показывает ошибку тредов и повторяет запрос', async () => {
    const { onRetryThreads } = renderView({
      threadsState: {
        status: 'error',
        message: 'Codex недоступен',
      },
    })

    const user = userEvent.setup()

    expect(screen.getByRole('alert')).toHaveTextContent('Codex недоступен')

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(onRetryThreads).toHaveBeenCalledTimes(1)
  })

  it('показывает пустую общую ленту тредов', () => {
    renderView({
      threadsState: {
        status: 'ready',
        threads: [],
        hasMore: false,
        isLoadingMore: false,
      },
    })

    expect(screen.getByText('Тредов пока нет.')).toBeInTheDocument()
  })

  it('показывает пустое состояние агента без тредов', () => {
    renderView({
      selectedAgentId: 'agent-main',
      threadsState: {
        status: 'ready',
        threads: [],
        hasMore: false,
        isLoadingMore: false,
      },
    })

    expect(screen.getByText('У агента пока нет тредов.')).toBeInTheDocument()
  })

  it('показывает загрузку списка агентов', () => {
    renderView({ agentsState: { status: 'loading' } })

    expect(screen.getByText('Загрузка агентов…')).toBeInTheDocument()
  })

  it('показывает пустое состояние, когда агентов ещё нет', () => {
    renderView({
      agentsState: { status: 'ready', agents: [] },
      threadsState: {
        status: 'ready',
        threads: [],
        hasMore: false,
        isLoadingMore: false,
      },
    })

    expect(
      screen.getByText('Ни один агент ещё не настроен.'),
    ).toBeInTheDocument()
  })

  it('показывает ошибку агентов и повторяет загрузку', async () => {
    const { onRetryAgents } = renderView({
      agentsState: { status: 'error', message: 'Ядро недоступно' },
    })

    const user = userEvent.setup()

    expect(screen.getByRole('alert')).toHaveTextContent('Ядро недоступно')

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(onRetryAgents).toHaveBeenCalledTimes(1)
  })

  it('передаёт смену поля и направления сортировки', async () => {
    const { onChangeField, onChangeDirection } = renderView()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Токены' }))
    await user.click(screen.getByRole('button', { name: 'По возрастанию' }))

    expect(onChangeField).toHaveBeenCalledWith('TOKENS_USED')
    expect(onChangeDirection).toHaveBeenCalledWith('ASC')
  })

  it('передаёт выбранного агента-фильтра из поля выбора', async () => {
    const { onSelectAgent } = renderView()
    const user = userEvent.setup()

    await user.click(screen.getByRole('combobox', { name: 'Агент' }))
    await user.click(screen.getByRole('option', { name: /Локальный агент/ }))

    expect(onSelectAgent).toHaveBeenCalledWith('agent-local')
  })

  it('сбрасывает фильтр на «Все агенты»', async () => {
    const { onSelectAgent } = renderView({ selectedAgentId: 'agent-main' })
    const user = userEvent.setup()

    await user.click(screen.getByRole('combobox', { name: 'Агент' }))
    await user.click(screen.getByRole('option', { name: 'Все агенты' }))

    expect(onSelectAgent).toHaveBeenCalledWith(undefined)
  })
})
