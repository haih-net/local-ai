import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AgentActivityContext } from '../ActivityProvider/context'
import { fetchAgents } from '../api/agents'
import type { AgentSummary } from '../api/contracts'
import type { ActivityRequest } from '../activity/interfaces'
import { TaskManagerStatus } from '.'

vi.mock('../api/agents', () => ({
  fetchAgents: vi.fn(),
}))

const mockedFetchAgents = vi.mocked(fetchAgents)

const agents: readonly AgentSummary[] = [
  {
    id: 'agent-1',
    name: 'Основной агент',
    configId: 'config-1',
    configName: 'Основная конфигурация',
    settings: {},
    createdAt: '2026-12-30T10:00:00.000Z',
    updatedAt: '2026-12-30T10:00:00.000Z',
  },
  {
    id: 'agent-2',
    name: 'Второй агент',
    configId: 'config-1',
    configName: 'Основная конфигурация',
    settings: {},
    createdAt: '2026-12-30T10:00:00.000Z',
    updatedAt: '2026-12-30T10:00:00.000Z',
  },
]

/** Создаёт активный запрос агента для контекста счётчиков. */
const createRequest = (
  overrides: Partial<ActivityRequest> = {},
): ActivityRequest => ({
  key: 'message:1',
  source: 'message',
  id: 'message-1',
  agentId: 'agent-1',
  title: 'Запрос',
  prompt: '',
  status: 'running',
  startedAt: '2026-12-30T10:00:00.000Z',
  updatedAt: '2026-12-30T10:00:00.000Z',
  turns: [],
  log: [],
  lastSequence: 1,
  ...overrides,
})

/** Подключает счётчики к тестовому контексту живого потока агентов. */
const renderStatus = (
  requests: readonly ActivityRequest[],
  onOpen: () => void = () => undefined,
) =>
  render(
    <AgentActivityContext.Provider
      value={{
        requests,
        connectionStatus: 'connected',
        applyTaskSnapshot: () => undefined,
      }}
    >
      <TaskManagerStatus onOpen={onOpen} />
    </AgentActivityContext.Provider>,
  )

describe('TaskManagerStatus', () => {
  beforeEach(() => {
    mockedFetchAgents.mockResolvedValue(agents)
  })

  it('показывает работающих агентов с числом диалогов и суммарные показатели', async () => {
    renderStatus([
      createRequest({
        key: 'message:1',
        agentId: 'agent-1',
        context: { tokens: 1000, window: 122000, estimated: false },
        turns: [
          {
            id: 'turn-1',
            status: 'running',
            startedAt: '2026-12-30T10:00:00.000Z',
            updatedAt: '2026-12-30T10:00:00.000Z',
            items: [
              {
                id: 'item-1',
                kind: 'tool',
                title: 'exec',
                text: '',
                status: 'running',
              },
            ],
            log: [],
          },
        ],
      }),
      createRequest({ key: 'message:2', agentId: 'agent-1' }),
      createRequest({
        key: 'task:3',
        source: 'task',
        id: 'task-3',
        agentId: 'agent-2',
        status: 'waiting',
      }),
      createRequest({
        key: 'message:4',
        agentId: 'agent-2',
        status: 'succeeded',
      }),
    ])

    expect(
      await screen.findByRole('button', {
        name: 'Основной агент: активных диалогов 2. Открыть таск-менеджер',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Второй агент: активных диалогов 1. Открыть таск-менеджер',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Выполняется задач: 3/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Суммарный контекст активных задач: 1 000',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Суммарные ходы активных задач: 1' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Суммарные вызовы инструментов активных задач: 1',
      }),
    ).toBeInTheDocument()
  })

  it('передаёт клик по счётчикам в открытие окна таск-менеджера', async () => {
    const onOpen = vi.fn()
    const user = userEvent.setup()

    renderStatus([], onOpen)

    await user.click(
      screen.getByRole('button', { name: /Выполняется задач: 0/ }),
    )

    expect(onOpen).toHaveBeenCalledTimes(1)
  })
})
