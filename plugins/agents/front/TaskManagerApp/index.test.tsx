import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AgentActivityProvider } from '../ActivityProvider'
import {
  subscribeAgentActivity,
  type AgentActivitySubscriptionHandlers,
} from '../api/activitySocket'
import { cancelAgentMessage, streamAgentMessage } from '../api/agentStream'
import { fetchAgents } from '../api/agents'
import type {
  AgentActivityEvent,
  AgentSummary,
  AgentTaskEventView,
  AgentTaskView,
} from '../api/contracts'
import {
  cancelAgentTask,
  continueAgentTask,
  createAgentTask,
  fetchAgentTaskEvents,
  fetchAgentTasks,
  respondAgentRequest,
} from '../api/tasks'
import { TaskManagerApp } from '.'

vi.mock('../api/activitySocket', () => ({
  subscribeAgentActivity: vi.fn(),
}))

vi.mock('../api/agents', () => ({
  fetchAgents: vi.fn(),
}))

vi.mock('../api/tasks', () => ({
  fetchAgentTasks: vi.fn(),
  fetchAgentTaskEvents: vi.fn(),
  createAgentTask: vi.fn(),
  continueAgentTask: vi.fn(),
  cancelAgentTask: vi.fn(),
  respondAgentRequest: vi.fn(),
}))

vi.mock('../api/agentStream', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/agentStream')>()

  return {
    ...actual,
    streamAgentMessage: vi.fn(),
    cancelAgentMessage: vi.fn(),
  }
})

const mockedSubscribe = vi.mocked(subscribeAgentActivity)
const mockedFetchAgents = vi.mocked(fetchAgents)
const mockedFetchTasks = vi.mocked(fetchAgentTasks)
const mockedFetchTaskEvents = vi.mocked(fetchAgentTaskEvents)
const mockedCreateTask = vi.mocked(createAgentTask)
const mockedContinueTask = vi.mocked(continueAgentTask)
const mockedCancelTask = vi.mocked(cancelAgentTask)
const mockedRespond = vi.mocked(respondAgentRequest)
const mockedCancelMessage = vi.mocked(cancelAgentMessage)
const mockedStreamMessage = vi.mocked(streamAgentMessage)

const testAgent: AgentSummary = {
  id: 'agent-1',
  name: 'Основной агент',
  configId: 'config-1',
  configName: 'Основная конфигурация',
  settings: {},
  createdAt: '2026-12-25T10:00:00.000Z',
  updatedAt: '2026-12-25T10:00:00.000Z',
}

/** Создаёт снимок сохраняемой задачи для тестов таск-менеджера. */
const createTask = (overrides: Partial<AgentTaskView> = {}): AgentTaskView => ({
  id: 'task-1',
  providerId: 'agent-1',
  adapterId: 'core-codex',
  title: 'Проверь журнал',
  status: 'running',
  turns: [
    {
      id: 'turn-1',
      input: 'Проверь журнал',
      status: 'running',
      createdAt: '2026-12-27T10:00:00.000Z',
      startedAt: '2026-12-27T10:00:00.500Z',
    },
  ],
  messages: [
    {
      id: 'message-1',
      role: 'user',
      text: 'Проверь журнал',
      createdAt: '2026-12-27T10:00:00.000Z',
    },
  ],
  createdAt: '2026-12-27T10:00:00.000Z',
  updatedAt: '2026-12-27T10:00:01.000Z',
  ...overrides,
})

/** Создаёт сохранённое событие задачи для восстановления карточки. */
const createTaskEvent = (
  sequence: number,
  type: string,
  payload: AgentTaskEventView['payload'],
  overrides: Partial<AgentTaskEventView> = {},
): AgentTaskEventView => ({
  id: `event-${sequence}`,
  sequence,
  taskId: 'task-1',
  turnId: 'turn-1',
  type,
  payload,
  createdAt: '2026-12-27T10:00:00.000Z',
  ...overrides,
})

type TestEvent = Partial<Omit<AgentActivityEvent, 'type' | 'payload'>> &
  Pick<AgentActivityEvent, 'type' | 'payload'>

/** Создаёт событие живого потока для проверки таск-менеджера. */
const createEvent = ({
  sequence,
  type,
  payload,
  ...overrides
}: TestEvent & { readonly sequence: number }): AgentActivityEvent => ({
  sequence,
  source: 'message',
  type,
  providerId: 'core-codex',
  conversationId: 'window-1',
  invocationId: 'inv-1',
  payload,
  createdAt: '2026-12-25T10:00:00.000Z',
  ...overrides,
})

let handlers: AgentActivitySubscriptionHandlers | undefined

/** Монтирует таск-менеджер с провайдером живого потока агентов. */
const renderTaskManager = (): void => {
  render(
    <AgentActivityProvider>
      <TaskManagerApp />
    </AgentActivityProvider>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  handlers = undefined
  mockedSubscribe.mockImplementation((nextHandlers) => {
    handlers = nextHandlers

    return () => undefined
  })
  mockedFetchAgents.mockResolvedValue([testAgent])
  mockedFetchTasks.mockResolvedValue([])
  mockedFetchTaskEvents.mockResolvedValue([])
})

describe('TaskManagerApp', () => {
  it('показывает живые запросы и выполнение инструментов из общего потока', () => {
    renderTaskManager()
    act(() => {
      handlers?.onStatusChange('connected')
    })

    expect(screen.getByText('Поток подключён')).toBeInTheDocument()
    expect(screen.getByText(/Пока нет запросов/)).toBeInTheDocument()

    act(() => {
      handlers?.onEvent(
        createEvent({
          sequence: 1,
          type: 'message.accepted',
          invocationId: 'inv-1',
          payload: { text: 'Проверь проект' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 2,
          type: 'turn.started',
          invocationId: 'inv-1',
          turnId: 'turn-1',
          payload: { status: 'inProgress' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 3,
          type: 'item.started',
          invocationId: 'inv-1',
          turnId: 'turn-1',
          itemId: 'tool-1',
          itemType: 'commandExecution',
          payload: { name: 'shell', input: { command: 'ls' } },
        }),
      )
    })

    expect(screen.getByText('Проверь проект')).toBeInTheDocument()
    expect(screen.getByText('Выполняются · 1')).toBeInTheDocument()
    expect(screen.getByText('Инструмент · shell')).toBeInTheDocument()
    expect(screen.getByText('ls')).toBeInTheDocument()

    act(() => {
      handlers?.onEvent(
        createEvent({
          sequence: 4,
          type: 'item.completed',
          invocationId: 'inv-1',
          turnId: 'turn-1',
          itemId: 'tool-1',
          itemType: 'commandExecution',
          payload: { output: { exitCode: 0, output: 'a.txt' }, isError: false },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 5,
          type: 'item.delta',
          invocationId: 'inv-1',
          turnId: 'turn-1',
          itemId: 'msg-1',
          payload: { text: 'Го' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 6,
          type: 'item.delta',
          invocationId: 'inv-1',
          turnId: 'turn-1',
          itemId: 'msg-1',
          payload: { text: 'тово' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 7,
          type: 'item.completed',
          invocationId: 'inv-1',
          turnId: 'turn-1',
          itemId: 'msg-1',
          payload: { text: 'Готово' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 8,
          type: 'turn.completed',
          invocationId: 'inv-1',
          turnId: 'turn-1',
          payload: { status: 'completed' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 9,
          type: 'message.completed',
          invocationId: 'inv-1',
          payload: { content: 'Готово' },
        }),
      )
    })

    expect(screen.getByText('Завершённые · 1')).toBeInTheDocument()
    expect(screen.getAllByText('Завершено').length).toBeGreaterThan(0)
    expect(screen.getByText('Готово')).toBeInTheDocument()
  })

  it('показывает запросы из curl наравне с запросами окна агента', () => {
    renderTaskManager()

    act(() => {
      handlers?.onStatusChange('connected')
      handlers?.onEvent(
        createEvent({
          sequence: 1,
          type: 'message.accepted',
          invocationId: 'ui-inv',
          conversationId: 'window-1',
          payload: { text: 'Из окна' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 2,
          type: 'message.accepted',
          invocationId: 'curl-inv',
          conversationId: 'curl-request',
          payload: { text: 'Из curl' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 3,
          type: 'message.completed',
          invocationId: 'curl-inv',
          conversationId: 'curl-request',
          payload: { content: 'Ответ curl' },
        }),
      )
    })

    expect(screen.getByText('Из окна')).toBeInTheDocument()
    expect(screen.getByText('Из curl')).toBeInTheDocument()
    expect(screen.getByText('Ответ curl')).toBeInTheDocument()
    expect(screen.getByText('Выполняются · 1')).toBeInTheDocument()
    expect(screen.getByText('Завершённые · 1')).toBeInTheDocument()

    expect(
      screen.getByRole('article', { name: 'Запрос Из curl' }),
    ).toHaveTextContent('диалог: curl-request')
  })

  it('не показывает запрос выполняющимся при потере связи и помечает его устаревшим', () => {
    renderTaskManager()

    act(() => {
      handlers?.onStatusChange('connected')
      handlers?.onEvent(
        createEvent({
          sequence: 1,
          type: 'message.accepted',
          payload: { text: 'Долгий запрос' },
        }),
      )
    })

    expect(screen.getByText('Выполняется')).toBeInTheDocument()

    act(() => {
      handlers?.onStatusChange('disconnected')
    })

    expect(screen.getByText(/Связь с сервером потеряна/)).toBeInTheDocument()
    expect(screen.getAllByText('Нет связи')).toHaveLength(2)
    expect(screen.queryByText('Выполняется')).not.toBeInTheDocument()

    act(() => {
      handlers?.onStatusChange('connecting')
      handlers?.onStatusChange('connected')
    })

    expect(
      screen.queryByText(/Связь с сервером потеряна/),
    ).not.toBeInTheDocument()
    expect(screen.getByText('Нет данных')).toBeInTheDocument()
  })

  it('раскрывает длинный текст и показывает ошибку выполнения запроса', async () => {
    const user = userEvent.setup()
    const longPrompt = 'А'.repeat(400)

    renderTaskManager()

    act(() => {
      handlers?.onStatusChange('connected')
      handlers?.onEvent(
        createEvent({
          sequence: 1,
          type: 'message.accepted',
          payload: { text: longPrompt },
        }),
      )
    })

    expect(screen.getByText(`${'А'.repeat(360)}…`)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Показать полностью' }))

    expect(screen.getByText(longPrompt)).toBeInTheDocument()

    act(() => {
      handlers?.onEvent(
        createEvent({
          sequence: 2,
          type: 'message.failed',
          payload: { code: 'adapter_error', message: 'Ошибка запуска' },
        }),
      )
    })

    const alert = screen.getByRole('alert')

    expect(alert).toHaveTextContent('adapter_error')
    expect(alert).toHaveTextContent('Ошибка запуска')
  })
})

describe('TaskManagerApp: сохраняемые задачи', () => {
  it('показывает активные и завершённые задачи с агентом, ходом и итогом', async () => {
    mockedFetchTasks.mockResolvedValue([
      createTask({ id: 'task-active', activeTurnId: 'turn-1' }),
      createTask({
        id: 'task-done',
        title: 'Итоговая задача',
        status: 'succeeded',
        result: 'Всё проверено',
        turns: [
          {
            id: 'turn-2',
            input: 'Итоговая задача',
            status: 'succeeded',
            createdAt: '2026-12-27T10:00:00.000Z',
            completedAt: '2026-12-27T10:00:02.000Z',
            result: 'Всё проверено',
          },
        ],
      }),
    ])

    renderTaskManager()

    expect(
      await screen.findByText('Ход 1 из 1 · Выполняется'),
    ).toBeInTheDocument()
    expect(screen.getByText('Выполняются · 1')).toBeInTheDocument()
    expect(screen.getByText('Завершённые · 1')).toBeInTheDocument()
    expect(
      screen.getByRole('article', { name: 'Запрос Проверь журнал' }),
    ).toHaveTextContent('Основной агент')
    expect(
      screen.getByRole('article', { name: 'Запрос Итоговая задача' }),
    ).toHaveTextContent('Основной агент')
    expect(screen.getByText('Всё проверено')).toBeInTheDocument()
  })

  it('создаёт задачу из формы и показывает её в списке', async () => {
    const user = userEvent.setup()
    const created = createTask({
      id: 'task-new',
      title: 'Проверить сборку',
      status: 'queued',
    })

    mockedCreateTask.mockResolvedValue(created)

    renderTaskManager()
    await waitFor(() => {
      expect(mockedFetchAgents).toHaveBeenCalled()
    })
    await screen.findByRole('combobox', { name: 'Агент' })

    await user.type(
      screen.getByRole('textbox', { name: 'Название' }),
      'Проверить сборку',
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Текст задачи' }),
      'Собери проект и покажи ошибки',
    )
    await user.click(screen.getByRole('button', { name: 'Создать задачу' }))

    await waitFor(() => {
      expect(mockedCreateTask).toHaveBeenCalledWith({
        clientRequestId: expect.any(String),
        providerId: 'agent-1',
        prompt: 'Собери проект и покажи ошибки',
        title: 'Проверить сборку',
      })
    })
    expect(await screen.findByText('Проверить сборку')).toBeInTheDocument()
    expect(screen.getByText('Выполняются · 1')).toBeInTheDocument()
  })

  it('продолжает завершённую задачу и отменяет активную через runtime', async () => {
    const user = userEvent.setup()
    const active = createTask({ id: 'task-active', title: 'Активная задача' })
    const done = createTask({
      id: 'task-done',
      title: 'Завершённая задача',
      status: 'succeeded',
      turns: [],
      messages: [],
    })

    mockedFetchTasks.mockResolvedValue([active, done])
    mockedContinueTask.mockResolvedValue(
      createTask({
        id: 'task-done',
        title: 'Завершённая задача',
        status: 'queued',
        updatedAt: '2026-12-27T10:00:05.000Z',
      }),
    )
    mockedCancelTask.mockResolvedValue(
      createTask({
        id: 'task-active',
        title: 'Активная задача',
        status: 'cancelled',
        updatedAt: '2026-12-27T10:00:05.000Z',
      }),
    )

    renderTaskManager()
    await screen.findByText('Завершённая задача')

    await user.type(
      screen.getByRole('textbox', { name: 'Продолжить задачу' }),
      'Добавь отчёт',
    )
    await user.click(screen.getByRole('button', { name: 'Продолжить' }))

    await waitFor(() => {
      expect(mockedContinueTask).toHaveBeenCalledWith({
        clientRequestId: expect.any(String),
        taskId: 'task-done',
        prompt: 'Добавь отчёт',
      })
    })

    const activeCard = screen.getByRole('article', {
      name: 'Запрос Активная задача',
    })

    await user.click(
      within(activeCard).getByRole('button', { name: 'Отменить' }),
    )

    await waitFor(() => {
      expect(mockedCancelTask).toHaveBeenCalledWith({
        clientRequestId: expect.any(String),
        taskId: 'task-active',
      })
    })
  })

  it('показывает запрошенное действие и основание подтверждения и передаёт решение', async () => {
    const user = userEvent.setup()
    const waiting = createTask({
      id: 'task-approval',
      title: 'Удалить временные файлы',
      status: 'waiting_approval',
      activeTurnId: 'turn-1',
      turns: [
        {
          id: 'turn-1',
          input: 'Удалить временные файлы',
          status: 'waiting_approval',
          createdAt: '2026-12-27T10:00:00.000Z',
          startedAt: '2026-12-27T10:00:00.500Z',
        },
      ],
    })

    mockedFetchTasks.mockResolvedValue([waiting])
    mockedFetchTaskEvents.mockResolvedValue([
      createTaskEvent(
        1,
        'task.created',
        { status: 'queued' },
        { taskId: 'task-approval' },
      ),
      createTaskEvent(
        2,
        'message.added',
        { role: 'user', text: 'Удалить временные файлы' },
        { taskId: 'task-approval' },
      ),
      createTaskEvent(
        3,
        'approval.requested',
        {
          requestId: 'approval-1',
          title: 'Выполнить команду rm',
          details: { command: 'rm -rf tmp' },
        },
        { taskId: 'task-approval' },
      ),
    ])
    mockedRespond.mockResolvedValue(
      createTask({ id: 'task-approval', status: 'running' }),
    )

    renderTaskManager()

    expect(await screen.findByText('Запрошенное действие')).toBeInTheDocument()
    expect(screen.getByText('Выполнить команду rm')).toBeInTheDocument()
    expect(screen.getByText('Основание')).toBeInTheDocument()
    expect(screen.getByText(/"command": "rm -rf tmp"/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Разрешить' }))

    await waitFor(() => {
      expect(mockedRespond).toHaveBeenCalledWith({
        clientRequestId: expect.any(String),
        taskId: 'task-approval',
        requestId: 'approval-1',
        response: { approved: true },
      })
    })
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Разрешить' }),
      ).not.toBeInTheDocument()
    })
  })

  it('показывает ответ на вопрос агента и передаёт ввод в runtime', async () => {
    const user = userEvent.setup()
    const waiting = createTask({
      id: 'task-input',
      status: 'waiting_input',
      activeTurnId: 'turn-1',
    })

    mockedFetchTasks.mockResolvedValue([waiting])
    mockedFetchTaskEvents.mockResolvedValue([
      createTaskEvent(
        1,
        'input.requested',
        { requestId: 'input-1', prompt: 'Какую ветку использовать?' },
        { taskId: 'task-input' },
      ),
    ])
    mockedRespond.mockResolvedValue(
      createTask({ id: 'task-input', status: 'running' }),
    )

    renderTaskManager()

    expect(
      await screen.findByText('Какую ветку использовать?'),
    ).toBeInTheDocument()

    await user.type(
      screen.getByRole('textbox', { name: 'Ответ агенту' }),
      'main',
    )
    await user.click(screen.getByRole('button', { name: 'Ответить' }))

    await waitFor(() => {
      expect(mockedRespond).toHaveBeenCalledWith({
        clientRequestId: expect.any(String),
        taskId: 'task-input',
        requestId: 'input-1',
        response: { input: 'main' },
      })
    })
  })

  it('различает ошибку адаптера и ошибку инструмента', async () => {
    mockedFetchTasks.mockResolvedValue([
      createTask({
        id: 'task-failed',
        status: 'failed',
        error: { code: 'adapter_error', message: 'Процесс завершился' },
        turns: [],
        messages: [],
      }),
    ])
    mockedFetchTaskEvents.mockResolvedValue([
      createTaskEvent(
        1,
        'task.created',
        { status: 'queued' },
        { taskId: 'task-failed' },
      ),
      createTaskEvent(
        2,
        'tool.call',
        { toolCallId: 'tool-1', name: 'shell', input: { command: 'pwd' } },
        { taskId: 'task-failed' },
      ),
      createTaskEvent(
        3,
        'tool.result',
        {
          toolCallId: 'tool-1',
          output: { text: 'нет каталога' },
          isError: true,
        },
        { taskId: 'task-failed' },
      ),
      createTaskEvent(
        4,
        'task.status_changed',
        {
          status: 'failed',
          error: { code: 'adapter_error', message: 'Процесс завершился' },
        },
        { taskId: 'task-failed' },
      ),
    ])

    renderTaskManager()

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Ошибка адаптера')
    })
    expect(screen.getByRole('alert')).toHaveTextContent('adapter_error')
    expect(screen.getByRole('alert')).toHaveTextContent('Процесс завершился')
    expect(screen.getByText('Ошибка инструмента')).toBeInTheDocument()
  })

  it('отменяет прямой вызов и отправляет новое сообщение в тот же тред', async () => {
    const user = userEvent.setup()
    mockedCancelMessage.mockResolvedValue('cancelled')
    mockedStreamMessage.mockResolvedValue(undefined)

    renderTaskManager()

    act(() => {
      handlers?.onStatusChange('connected')
      handlers?.onEvent(
        createEvent({
          sequence: 1,
          type: 'message.accepted',
          invocationId: 'inv-active',
          conversationId: 'window-1',
          payload: { text: 'Долгий запрос' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 2,
          type: 'message.accepted',
          invocationId: 'inv-done',
          conversationId: 'window-2',
          payload: { text: 'Прошлый запрос' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 3,
          type: 'session.changed',
          invocationId: 'inv-done',
          conversationId: 'window-2',
          payload: { sessionId: 'session-2' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 4,
          type: 'message.completed',
          invocationId: 'inv-done',
          conversationId: 'window-2',
          payload: { content: 'Готово', sessionId: 'session-2' },
        }),
      )
    })

    await user.click(screen.getByRole('button', { name: 'Отменить' }))

    await waitFor(() => {
      expect(mockedCancelMessage).toHaveBeenCalledWith('inv-active')
    })

    await user.type(
      screen.getByRole('textbox', { name: 'Новое сообщение' }),
      'Продолжим',
    )
    await user.click(screen.getByRole('button', { name: 'Отправить' }))

    await waitFor(() => {
      expect(mockedStreamMessage).toHaveBeenCalledWith(
        {
          providerId: 'core-codex',
          conversationId: 'window-2',
          message: 'Продолжим',
          clientRequestId: expect.any(String),
          sessionId: 'session-2',
        },
        expect.objectContaining({ onEvent: expect.any(Function) }),
      )
    })
  })

  it('показывает ошибку, если сохранённые задачи не загрузились', async () => {
    mockedFetchTasks.mockRejectedValue(new Error('Сервер недоступен'))

    renderTaskManager()

    expect(
      await screen.findByText(/Не удалось загрузить сохранённые задачи/),
    ).toBeInTheDocument()
  })
})

describe('TaskManagerApp: восстановление после обрыва', () => {
  it('перечитывает сохранённые задачи после восстановления связи', async () => {
    renderTaskManager()
    await waitFor(() => {
      expect(mockedFetchTasks).toHaveBeenCalledTimes(1)
    })

    act(() => {
      handlers?.onStatusChange('connected')
      handlers?.onStatusChange('disconnected')
      handlers?.onStatusChange('connecting')
      handlers?.onStatusChange('connected')
    })

    await waitFor(() => {
      expect(mockedFetchTasks).toHaveBeenCalledTimes(2)
    })
  })
})

describe('TaskManagerApp: расход токенов', () => {
  const firstUsage = {
    inputTokens: 27_600,
    cachedInputTokens: 26_500,
    cacheWriteInputTokens: 0,
    outputTokens: 296,
    reasoningOutputTokens: 160,
    totalTokens: 27_896,
  }

  const secondUsage = {
    inputTokens: 41_200,
    cachedInputTokens: 39_800,
    cacheWriteInputTokens: 1_200,
    outputTokens: 540,
    reasoningOutputTokens: 220,
    totalTokens: 41_740,
  }

  const firstContext = { tokens: 27_600, window: 122_000, estimated: false }
  const secondContext = { tokens: 41_200, window: 122_000, estimated: true }

  it('показывает расход по задаче и по ходу и раскрывает подробности тултипа', async () => {
    const user = userEvent.setup()

    renderTaskManager()

    act(() => {
      handlers?.onStatusChange('connected')
      handlers?.onEvent(
        createEvent({
          sequence: 1,
          type: 'message.accepted',
          payload: { text: 'Проверь проект' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 2,
          type: 'turn.started',
          turnId: 'turn-1',
          payload: { status: 'inProgress' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 3,
          type: 'token.usage',
          turnId: 'turn-1',
          payload: { turn: firstUsage, context: firstContext },
        }),
      )
    })

    expect(screen.getByText('Расход задачи')).toBeInTheDocument()
    expect(screen.getByText('Контекст')).toBeInTheDocument()
    expect(screen.getByText('27,6 тыс. / 122 тыс. (23%)')).toBeInTheDocument()
    expect(screen.getAllByText('27,6 тыс. / 26,5 тыс. / 296')).toHaveLength(2)
    expect(screen.getByText('Расход хода')).toBeInTheDocument()

    const [taskUsageValue, turnUsageValue] = screen.getAllByText(
      '27,6 тыс. / 26,5 тыс. / 296',
    )

    if (taskUsageValue === undefined || turnUsageValue === undefined) {
      throw new Error('Не найдены блоки расхода токенов')
    }

    await user.hover(taskUsageValue)

    const tooltip = screen.getByRole('tooltip')

    expect(tooltip).toHaveTextContent('Расход задачи')
    expect(tooltip).toHaveTextContent('27 600')
    expect(tooltip).toHaveTextContent('26 500')
    expect(tooltip).toHaveTextContent('0')
    expect(tooltip).toHaveTextContent('296')
    expect(tooltip).toHaveTextContent('160')
    expect(tooltip).toHaveTextContent('27 896')
    expect(tooltip).toHaveTextContent('вход включает кеш; кеш — из них')

    await user.unhover(taskUsageValue)

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    act(() => {
      turnUsageValue.focus()
    })

    expect(screen.getByRole('tooltip')).toHaveTextContent('Расход хода')
  })

  it('не показывает блоки расхода, пока не пришли события token.usage', () => {
    renderTaskManager()

    act(() => {
      handlers?.onStatusChange('connected')
      handlers?.onEvent(
        createEvent({
          sequence: 1,
          type: 'message.accepted',
          payload: { text: 'Без расхода' },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 2,
          type: 'turn.started',
          turnId: 'turn-1',
          payload: { status: 'inProgress' },
        }),
      )
    })

    expect(screen.getByText('Без расхода')).toBeInTheDocument()
    expect(screen.queryByText('Расход задачи')).not.toBeInTheDocument()
    expect(screen.queryByText('Расход хода')).not.toBeInTheDocument()
    expect(screen.queryByText('Контекст')).not.toBeInTheDocument()
  })

  it('суммирует расход задачи по ходам и показывает контекст последнего события', () => {
    renderTaskManager()

    act(() => {
      handlers?.onStatusChange('connected')
      handlers?.onEvent(
        createEvent({
          sequence: 1,
          source: 'task',
          type: 'task.event',
          taskId: 'task-1',
          turnId: 'turn-1',
          payload: {
            eventType: 'message.added',
            payload: { role: 'user', text: 'Проверь журнал' },
          },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 2,
          source: 'task',
          type: 'token.usage',
          taskId: 'task-1',
          turnId: 'turn-1',
          payload: { turn: firstUsage, context: firstContext },
        }),
      )
      handlers?.onEvent(
        createEvent({
          sequence: 3,
          source: 'task',
          type: 'token.usage',
          taskId: 'task-1',
          turnId: 'turn-2',
          payload: { turn: secondUsage, context: secondContext },
        }),
      )
    })

    expect(screen.getByText('Расход задачи')).toBeInTheDocument()
    expect(screen.getByText('68,8 тыс. / 66,3 тыс. / 836')).toBeInTheDocument()
    expect(screen.getByText('27,6 тыс. / 26,5 тыс. / 296')).toBeInTheDocument()
    expect(screen.getByText('41,2 тыс. / 39,8 тыс. / 540')).toBeInTheDocument()
    expect(screen.getByText('≈ 41,2 тыс. / 122 тыс. (34%)')).toBeInTheDocument()
  })
})
