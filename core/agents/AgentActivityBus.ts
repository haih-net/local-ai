import type {
  AgentActivityEvent,
  AgentActivityEventInput,
} from './messageContracts'

/** Параметры выборки и восстановления событий общего потока агентов. */
export interface AgentActivitySubscriptionOptions {
  readonly afterSequence?: number
  readonly providerId?: string
  readonly conversationId?: string
  readonly limit?: number
}

/** Границы хранения истории событий без привязки к конкретному транспорту. */
export interface AgentActivityBusOptions {
  readonly maxEvents?: number
}

/** Распределяет события агентов и хранит ограниченный хвост для переподключения. */
export class AgentActivityBus {
  private readonly listeners = new Set<(event: AgentActivityEvent) => void>()
  private readonly history: AgentActivityEvent[] = []
  private readonly maxEvents: number
  private nextSequence = 1

  /** Задаёт предел ограниченной истории общего потока. */
  constructor(options: AgentActivityBusOptions = {}) {
    this.maxEvents = Math.max(1, options.maxEvents ?? 2_000)
  }

  /** Публикует событие подписчикам, сохраняя его в ограниченной истории. */
  publish(input: AgentActivityEventInput): AgentActivityEvent {
    const event: AgentActivityEvent = {
      ...input,
      sequence: this.nextSequence++,
      createdAt: input.createdAt ?? new Date().toISOString(),
    }

    this.history.push(event)
    if (this.history.length > this.maxEvents) {
      this.history.splice(0, this.history.length - this.maxEvents)
    }

    for (const listener of this.listeners) {
      try {
        listener(event)
      } catch (error) {
        console.error('Ошибка обработчика живых событий агентов', error)
      }
    }

    return event
  }

  /** Возвращает сохранённый хвост событий после указанного номера. */
  list(
    options: AgentActivitySubscriptionOptions = {},
  ): readonly AgentActivityEvent[] {
    const afterSequence = options.afterSequence ?? 0
    const limit = Math.max(1, Math.min(options.limit ?? 1_000, 5_000))

    return this.history
      .filter(
        (event) =>
          event.sequence > afterSequence &&
          (options.providerId === undefined ||
            event.providerId === options.providerId) &&
          (options.conversationId === undefined ||
            event.conversationId === options.conversationId),
      )
      .slice(0, limit)
      .map((event) => structuredClone(event))
  }

  /** Подписывает клиента на события, возникшие после подключения. */
  subscribe(listener: (event: AgentActivityEvent) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
}
