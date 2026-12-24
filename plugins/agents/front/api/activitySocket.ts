import { createClient } from 'graphql-ws/client'

import type {
  AgentActivityEvent,
  AgentActivitySource,
  AgentActivityType,
  AgentJsonValue,
} from './contracts'

/** Состояние WebSocket-подписки на живой поток активности агентов. */
export type AgentActivityConnectionStatus =
  'connecting' | 'connected' | 'disconnected'

/** Обработчики событий и состояния подписки на активность агентов. */
export interface AgentActivitySubscriptionHandlers {
  readonly onEvent: (event: AgentActivityEvent) => void
  readonly onStatusChange: (status: AgentActivityConnectionStatus) => void
}

type GraphqlActivityType =
  | 'MESSAGE_ACCEPTED'
  | 'TURN_STARTED'
  | 'TURN_COMPLETED'
  | 'ITEM_STARTED'
  | 'ITEM_DELTA'
  | 'ITEM_COMPLETED'
  | 'INTERACTION_REQUESTED'
  | 'SESSION_CHANGED'
  | 'PROGRESS'
  | 'WARNING'
  | 'MESSAGE_COMPLETED'
  | 'MESSAGE_FAILED'
  | 'TASK_EVENT'
  | 'TOKEN_USAGE'

interface GraphqlAgentActivityEvent {
  readonly sequence: number
  readonly source: 'MESSAGE' | 'TASK'
  readonly type: GraphqlActivityType
  readonly providerId: string | null
  readonly conversationId: string | null
  readonly invocationId: string | null
  readonly taskId: string | null
  readonly turnId: string | null
  readonly itemId: string | null
  readonly itemType: string | null
  readonly payload: AgentJsonValue
  readonly createdAt: string
}

interface AgentActivitySubscriptionData {
  readonly agentActivity: GraphqlAgentActivityEvent
}

const AGENT_ACTIVITY_SUBSCRIPTION = `subscription AgentActivity($afterSequence: Int!) {
  agentActivity(afterSequence: $afterSequence) {
    sequence
    source
    type
    providerId
    conversationId
    invocationId
    taskId
    turnId
    itemId
    itemType
    payload
    createdAt
  }
}`

const ACTIVITY_TYPE_BY_GRAPHQL: Record<GraphqlActivityType, AgentActivityType> =
  {
    MESSAGE_ACCEPTED: 'message.accepted',
    TURN_STARTED: 'turn.started',
    TURN_COMPLETED: 'turn.completed',
    ITEM_STARTED: 'item.started',
    ITEM_DELTA: 'item.delta',
    ITEM_COMPLETED: 'item.completed',
    INTERACTION_REQUESTED: 'interaction.requested',
    SESSION_CHANGED: 'session.changed',
    PROGRESS: 'progress',
    WARNING: 'warning',
    MESSAGE_COMPLETED: 'message.completed',
    MESSAGE_FAILED: 'message.failed',
    TASK_EVENT: 'task.event',
    TOKEN_USAGE: 'token.usage',
  }

/** Задержка повторного подключения после обрыва WebSocket. */
const RECONNECT_DELAY_MS = 1_000

/** Строит WebSocket-адрес общего GraphQL-контура ядра. */
const createGraphqlWebSocketUrl = (): string => {
  const url = new URL('/api/graphql', window.location.href)

  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'

  return url.toString()
}

/** Преобразует GraphQL-событие в общий доменный формат плагина. */
const toAgentActivityEvent = (
  event: GraphqlAgentActivityEvent,
): AgentActivityEvent => {
  const source: AgentActivitySource =
    event.source === 'TASK' ? 'task' : 'message'

  return {
    sequence: event.sequence,
    source,
    type: ACTIVITY_TYPE_BY_GRAPHQL[event.type],
    ...(event.providerId === null ? {} : { providerId: event.providerId }),
    ...(event.conversationId === null
      ? {}
      : { conversationId: event.conversationId }),
    ...(event.invocationId === null
      ? {}
      : { invocationId: event.invocationId }),
    ...(event.taskId === null ? {} : { taskId: event.taskId }),
    ...(event.turnId === null ? {} : { turnId: event.turnId }),
    ...(event.itemId === null ? {} : { itemId: event.itemId }),
    ...(event.itemType === null ? {} : { itemType: event.itemType }),
    payload: event.payload,
    createdAt: event.createdAt,
  }
}

/** Подписывает клиента на поток активности и переподключает хвост по sequence. */
export function subscribeAgentActivity(
  handlers: AgentActivitySubscriptionHandlers,
): () => void {
  let disposed = false
  let afterSequence = 0
  let generation = 0
  let client: ReturnType<typeof createClient> | undefined
  let disposeSubscription: (() => void) | undefined
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined

  /** Закрывает текущее соединение, чтобы его события не смешались с новым. */
  const closeCurrentConnection = (): void => {
    generation += 1
    disposeSubscription?.()
    disposeSubscription = undefined
    const previousClient = client
    client = undefined
    if (previousClient !== undefined) {
      void previousClient.dispose()
    }
  }

  /** Планирует одно повторное подключение с последней полученной позиции. */
  const scheduleReconnect = (expectedGeneration: number): void => {
    if (
      disposed ||
      expectedGeneration !== generation ||
      reconnectTimer !== undefined
    ) {
      return
    }

    handlers.onStatusChange('disconnected')
    reconnectTimer = setTimeout(() => {
      reconnectTimer = undefined
      connect()
    }, RECONNECT_DELAY_MS)
  }

  /** Открывает WebSocket-подписку с текущим afterSequence. */
  const connect = (): void => {
    if (disposed) {
      return
    }

    closeCurrentConnection()
    const currentGeneration = generation
    handlers.onStatusChange('connecting')

    const nextClient = createClient({
      url: createGraphqlWebSocketUrl(),
      lazy: false,
      retryAttempts: 0,
      on: {
        connected: () => {
          if (currentGeneration === generation) {
            handlers.onStatusChange('connected')
          }
        },
        closed: () => scheduleReconnect(currentGeneration),
        error: (error) => {
          console.error(
            'Ошибка WebSocket-подписки на активность агентов',
            error,
          )
          scheduleReconnect(currentGeneration)
        },
      },
    })

    client = nextClient
    disposeSubscription = nextClient.subscribe<AgentActivitySubscriptionData>(
      {
        query: AGENT_ACTIVITY_SUBSCRIPTION,
        variables: { afterSequence },
      },
      {
        next: (message) => {
          if (currentGeneration !== generation) {
            return
          }
          const event = message.data?.agentActivity

          if (event !== undefined && event !== null) {
            afterSequence = Math.max(afterSequence, event.sequence)
            handlers.onEvent(toAgentActivityEvent(event))
          }
        },
        error: (error) => {
          console.error('Ошибка потока активности агентов', error)
          scheduleReconnect(currentGeneration)
        },
        complete: () => scheduleReconnect(currentGeneration),
      },
    )
  }

  connect()

  return () => {
    disposed = true
    if (reconnectTimer !== undefined) {
      clearTimeout(reconnectTimer)
    }
    closeCurrentConnection()
  }
}
