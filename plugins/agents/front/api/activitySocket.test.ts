import { createClient } from 'graphql-ws/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { subscribeAgentActivity } from './activitySocket'

vi.mock('graphql-ws/client', () => ({
  createClient: vi.fn(),
}))

interface FakeClientOptions {
  readonly on?: {
    readonly connected?: () => void
    readonly closed?: () => void
    readonly error?: (error: unknown) => void
  }
}

interface FakeSubscriptionHandlers {
  readonly next: (message: unknown) => void
  readonly error: (error: unknown) => void
  readonly complete: () => void
}

interface FakeClient {
  readonly options: FakeClientOptions
  readonly subscribe: ReturnType<typeof vi.fn>
  readonly dispose: ReturnType<typeof vi.fn>
}

interface ActivityMessage {
  readonly sequence: number
  readonly type: string
  readonly payload: Record<string, unknown>
}

/** Собирает GraphQL-сообщение подписки активности с заданным событием. */
const createActivityMessage = (event: ActivityMessage): unknown => ({
  data: {
    agentActivity: {
      sequence: event.sequence,
      source: 'MESSAGE',
      type: event.type,
      agentId: 'agent-1',
      sessionId: 'session-1',
      invocationId: 'inv-1',
      taskId: null,
      turnId: null,
      itemId: null,
      itemType: null,
      payload: event.payload,
      createdAt: '2026-12-27T10:00:00.000Z',
    },
  },
})

const clients: FakeClient[] = []

describe('subscribeAgentActivity', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    clients.length = 0
    vi.mocked(createClient).mockImplementation(((
      options: FakeClientOptions,
    ) => {
      const client: FakeClient = {
        options,
        subscribe: vi.fn(),
        dispose: vi.fn(async () => undefined),
      }

      clients.push(client)
      return client as unknown as ReturnType<typeof createClient>
    }) as typeof createClient)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.resetAllMocks()
  })

  it('после обрыва переподписывается с последнего sequence и догружает пропущенное', () => {
    const onEvent = vi.fn()
    const onStatusChange = vi.fn()

    const unsubscribe = subscribeAgentActivity({ onEvent, onStatusChange })

    expect(clients).toHaveLength(1)
    expect(clients[0]?.subscribe.mock.calls[0]?.[0]).toMatchObject({
      variables: { afterSequence: 0 },
    })

    const firstHandlers = clients[0]?.subscribe.mock.calls[0]?.[1] as
      FakeSubscriptionHandlers | undefined

    clients[0]?.options.on?.connected?.()
    firstHandlers?.next(
      createActivityMessage({
        sequence: 3,
        type: 'MESSAGE_ACCEPTED',
        payload: { text: 'Первый' },
      }),
    )

    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        sequence: 3,
        type: 'message.accepted',
        sessionId: 'session-1',
      }),
    )

    clients[0]?.options.on?.closed?.()
    expect(onStatusChange).toHaveBeenLastCalledWith('disconnected')

    vi.advanceTimersByTime(1_000)

    expect(clients).toHaveLength(2)
    expect(clients[1]?.subscribe.mock.calls[0]?.[0]).toMatchObject({
      variables: { afterSequence: 3 },
    })

    const secondHandlers = clients[1]?.subscribe.mock.calls[0]?.[1] as
      FakeSubscriptionHandlers | undefined

    clients[1]?.options.on?.connected?.()
    secondHandlers?.next(
      createActivityMessage({
        sequence: 7,
        type: 'MESSAGE_COMPLETED',
        payload: { content: 'Готово' },
      }),
    )

    expect(onEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ sequence: 7, type: 'message.completed' }),
    )
    expect(onStatusChange).toHaveBeenNthCalledWith(1, 'connecting')
    expect(onStatusChange).toHaveBeenNthCalledWith(2, 'connected')
    expect(onStatusChange).toHaveBeenNthCalledWith(3, 'disconnected')
    expect(onStatusChange).toHaveBeenNthCalledWith(4, 'connecting')
    expect(onStatusChange).toHaveBeenNthCalledWith(5, 'connected')

    unsubscribe()
  })

  it('прекращает переподключение после отписки', () => {
    const unsubscribe = subscribeAgentActivity({
      onEvent: vi.fn(),
      onStatusChange: vi.fn(),
    })

    clients[0]?.options.on?.closed?.()
    unsubscribe()
    vi.advanceTimersByTime(5_000)

    expect(clients).toHaveLength(1)
  })

  it('преобразует событие TOKEN_USAGE в token.usage', () => {
    const onEvent = vi.fn()
    const unsubscribe = subscribeAgentActivity({
      onEvent,
      onStatusChange: vi.fn(),
    })

    const handlers = clients[0]?.subscribe.mock.calls[0]?.[1] as
      FakeSubscriptionHandlers | undefined

    const payload = {
      turn: {
        inputTokens: 27_600,
        cachedInputTokens: 26_500,
        outputTokens: 296,
        totalTokens: 27_896,
      },
      context: { tokens: 27_600, window: 122_000, estimated: false },
    }

    handlers?.next(
      createActivityMessage({
        sequence: 4,
        type: 'TOKEN_USAGE',
        payload,
      }),
    )

    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        sequence: 4,
        type: 'token.usage',
        payload,
      }),
    )

    unsubscribe()
  })
})
