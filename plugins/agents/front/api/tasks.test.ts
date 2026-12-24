import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  cancelAgentTask,
  continueAgentTask,
  createAgentTask,
  fetchAgentTaskEvents,
  fetchAgentTasks,
  respondAgentRequest,
} from './tasks'

interface GraphqlRequest {
  readonly query: string
  readonly variables: Record<string, unknown>
}

/** Подменяет fetch и возвращает переданный запрос GraphQL для проверки. */
const stubGraphql = (
  data: unknown,
): { readonly request: () => GraphqlRequest | undefined } => {
  let captured: GraphqlRequest | undefined

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      captured = JSON.parse(String(init?.body)) as GraphqlRequest

      return new Response(JSON.stringify({ data }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }),
  )

  return { request: () => captured }
}

const graphqlTask = {
  id: 'task-1',
  providerId: 'agent-1',
  adapterId: 'core-codex',
  title: 'Проверить проект',
  status: 'WAITING_APPROVAL',
  sessionId: 'session-1',
  activeTurnId: 'turn-1',
  result: null,
  error: null,
  createdAt: '2026-12-27T10:00:00.000Z',
  updatedAt: '2026-12-27T10:00:05.000Z',
  messages: [
    {
      id: 'message-1',
      role: 'user',
      text: 'Проверить проект',
      createdAt: '2026-12-27T10:00:00.000Z',
    },
  ],
  turns: [
    {
      id: 'turn-1',
      input: 'Проверить проект',
      status: 'WAITING_APPROVAL',
      createdAt: '2026-12-27T10:00:00.000Z',
      startedAt: '2026-12-27T10:00:01.000Z',
      completedAt: null,
      result: null,
      error: null,
    },
  ],
}

describe('api/tasks', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('нормализует снимок задачи из GraphQL, включая статусы и nullable-поля', async () => {
    stubGraphql({ agentTasks: [graphqlTask] })

    await expect(fetchAgentTasks()).resolves.toEqual([
      {
        id: 'task-1',
        providerId: 'agent-1',
        adapterId: 'core-codex',
        title: 'Проверить проект',
        status: 'waiting_approval',
        sessionId: 'session-1',
        activeTurnId: 'turn-1',
        createdAt: '2026-12-27T10:00:00.000Z',
        updatedAt: '2026-12-27T10:00:05.000Z',
        messages: [
          {
            id: 'message-1',
            role: 'user',
            text: 'Проверить проект',
            createdAt: '2026-12-27T10:00:00.000Z',
          },
        ],
        turns: [
          {
            id: 'turn-1',
            input: 'Проверить проект',
            status: 'waiting_approval',
            createdAt: '2026-12-27T10:00:00.000Z',
            startedAt: '2026-12-27T10:00:01.000Z',
          },
        ],
      },
    ])
  })

  it('загружает журнал задач с позиции sequence и нормализует nullable-поля', async () => {
    const { request } = stubGraphql({
      agentTaskEvents: [
        {
          id: 'event-1',
          sequence: 4,
          taskId: 'task-1',
          turnId: null,
          type: 'task.created',
          payload: { status: 'queued' },
          createdAt: '2026-12-27T10:00:00.000Z',
        },
      ],
    })

    await expect(fetchAgentTaskEvents()).resolves.toEqual([
      {
        id: 'event-1',
        sequence: 4,
        taskId: 'task-1',
        type: 'task.created',
        payload: { status: 'queued' },
        createdAt: '2026-12-27T10:00:00.000Z',
      },
    ])
    expect(request()?.variables).toEqual({ afterSequence: 0, limit: 5_000 })
  })

  it('создаёт задачу с заголовком и возвращает нормализованный снимок', async () => {
    const { request } = stubGraphql({ createAgentTask: graphqlTask })

    const task = await createAgentTask({
      clientRequestId: 'request-1',
      providerId: 'agent-1',
      prompt: 'Проверить проект',
      title: 'Проверка',
    })

    expect(task.id).toBe('task-1')
    expect(task.status).toBe('waiting_approval')
    expect(request()?.variables).toEqual({
      clientRequestId: 'request-1',
      providerId: 'agent-1',
      prompt: 'Проверить проект',
      title: 'Проверка',
    })
  })

  it('передаёт команды продолжения, отмены и ответа на запрос runtime', async () => {
    const continueRequest = stubGraphql({ continueAgentTask: graphqlTask })
    await continueAgentTask({
      clientRequestId: 'request-2',
      taskId: 'task-1',
      prompt: 'Ещё',
    })
    expect(continueRequest.request()?.variables).toEqual({
      clientRequestId: 'request-2',
      taskId: 'task-1',
      prompt: 'Ещё',
    })

    const cancelRequest = stubGraphql({ cancelAgentTask: graphqlTask })
    await cancelAgentTask({ clientRequestId: 'request-3', taskId: 'task-1' })
    expect(cancelRequest.request()?.variables).toEqual({
      clientRequestId: 'request-3',
      taskId: 'task-1',
    })

    const respondRequest = stubGraphql({ respondAgentRequest: graphqlTask })
    await respondAgentRequest({
      clientRequestId: 'request-4',
      taskId: 'task-1',
      requestId: 'approval-1',
      response: { approved: true },
    })
    expect(respondRequest.request()?.variables).toEqual({
      clientRequestId: 'request-4',
      taskId: 'task-1',
      requestId: 'approval-1',
      response: { approved: true },
    })
  })
})
