import { randomUUID } from 'node:crypto'

import type { AgentActivityBus } from './AgentActivityBus'
import type { AgentRegistry } from './AgentRegistry'
import type {
  AgentAdapter,
  AgentAdapterEvent,
  AgentError,
  AgentJsonValue,
  AgentProvider,
  AgentTurnHandle,
} from './contracts'
import {
  agentMessageResultFromTurn,
  agentTokenUsagePayload,
  type AgentActivityEvent,
  type AgentActivityEventType,
  type AgentMessageInvocation,
  type AgentMessageInvocationStatus,
  type AgentMessageResult,
  type SendAgentMessageCommand,
} from './messageContracts'

/** Параметры прямого вызова агента без создания сохраняемой задачи. */
export interface AgentMessageRuntimeOptions {
  readonly registry: AgentRegistry
  readonly activity: AgentActivityBus
  readonly createId?: () => string
  readonly maxInputChars?: number
  readonly maxEventPayloadChars?: number
  readonly maxEventsPerInvocation?: number
  readonly maxRetainedInvocations?: number
}

/** Параметры подключения транспорта к уже идущему или завершённому вызову. */
export interface AgentMessageSubscriptionOptions {
  readonly afterSequence?: number
  readonly closeSignal?: AbortSignal
}

/** Ошибка адресации вызовов сообщений, не зависящая от GraphQL и HTTP. */
export class AgentMessageRuntimeError extends Error {
  readonly code: AgentError['code']
  readonly diagnostic?: string

  /** Сохраняет нормализованный код и техническую диагностику ошибки. */
  constructor(code: AgentError['code'], message: string, diagnostic?: string) {
    super(message)
    this.name = 'AgentMessageRuntimeError'
    this.code = code
    this.diagnostic = diagnostic
  }
}

interface Deferred<T> {
  readonly promise: Promise<T>
  readonly resolve: (value: T) => void
}

/** Создаёт отложенный результат, который всегда разрешается без reject. */
function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((next) => {
    resolve = next
  })

  return { promise, resolve }
}

interface MessageInvocationRecord {
  readonly id: string
  readonly clientRequestId?: string
  readonly requestFingerprint: string
  readonly providerId: string
  readonly conversationId: string
  sessionId?: string
  status: AgentMessageInvocationStatus
  result?: string
  error?: AgentError
  readonly createdAt: string
  updatedAt: string
  readonly events: AgentActivityEvent[]
  readonly listeners: Set<(event: AgentActivityEvent) => void>
  readonly completion: Deferred<AgentMessageResult>
  handle?: AgentTurnHandle
  cancelRequested: boolean
}

/** Исполняет сообщения независимо от соединения и хранит ограниченный журнал вызова. */
export class AgentMessageRuntime {
  private readonly registry: AgentRegistry
  private readonly activity: AgentActivityBus
  private readonly createId: () => string
  private readonly maxInputChars: number
  private readonly maxEventPayloadChars: number
  private readonly maxEventsPerInvocation: number
  private readonly maxRetainedInvocations: number
  private readonly invocations = new Map<string, MessageInvocationRecord>()
  private readonly clientRequestIds = new Map<string, MessageInvocationRecord>()
  private closing = false

  /** Сохраняет общий реестр провайдеров и шину живых событий. */
  constructor(options: AgentMessageRuntimeOptions) {
    this.registry = options.registry
    this.activity = options.activity
    this.createId = options.createId ?? randomUUID
    this.maxInputChars = options.maxInputChars ?? 64_000
    this.maxEventPayloadChars = options.maxEventPayloadChars ?? 64_000
    this.maxEventsPerInvocation = options.maxEventsPerInvocation ?? 2_000
    this.maxRetainedInvocations = options.maxRetainedInvocations ?? 100
  }

  /** Запускает вызов в памяти сервера и сразу возвращает его снимок. */
  start(command: SendAgentMessageCommand): AgentMessageInvocation {
    const providerId = command.providerId.trim()
    const clientRequestId = this.normalizeClientRequestId(
      command.clientRequestId,
    )

    const conversationId = command.conversationId?.trim() || this.createId()
    const requestFingerprint = this.createRequestFingerprint(
      providerId,
      command,
    )

    if (clientRequestId !== undefined) {
      const existing = this.clientRequestIds.get(clientRequestId)

      if (existing !== undefined) {
        if (existing.requestFingerprint === requestFingerprint) {
          return this.toView(existing)
        }

        return this.toView(
          this.failInvocation({
            providerId,
            conversationId,
            error: {
              code: 'idempotency_conflict',
              message: 'clientRequestId уже использован для другого сообщения',
            },
          }),
        )
      }
    }

    const invocationId = clientRequestId ?? this.createId()
    if (this.invocations.has(invocationId)) {
      return this.toView(
        this.failInvocation({
          providerId,
          conversationId,
          error: {
            code: 'idempotency_conflict',
            message: 'Идентификатор вызова уже занят другим запросом',
          },
        }),
      )
    }

    const fail = (
      code: AgentError['code'],
      message: string,
      diagnostic?: string,
    ): AgentMessageInvocation =>
      this.toView(
        this.failInvocation(
          {
            providerId,
            conversationId,
            ...(clientRequestId === undefined ? {} : { clientRequestId }),
            invocationId,
            requestFingerprint,
            error: {
              code,
              message,
              ...(diagnostic === undefined ? {} : { diagnostic }),
            },
          },
          true,
        ),
      )

    if (this.closing) {
      return fail('invalid_state', 'Сервер уже остановлен')
    }
    if (providerId.length === 0) {
      return fail('validation', 'Не указан провайдер')
    }
    if (
      typeof command.message !== 'string' ||
      command.message.trim().length === 0
    ) {
      return fail('validation', 'Сообщение не должно быть пустым')
    }
    if (command.message.length > this.maxInputChars) {
      return fail('input_too_large', 'Сообщение превышает допустимый размер')
    }

    const provider = this.registry.getProvider(providerId)
    const adapter =
      provider === undefined
        ? undefined
        : this.registry.getAdapter(provider.adapterId)

    if (
      provider === undefined ||
      !provider.available ||
      adapter === undefined
    ) {
      return fail(
        'provider_unavailable',
        provider === undefined
          ? `Провайдер ${providerId} не зарегистрирован`
          : `Провайдер ${providerId} недоступен: ${provider.unavailableReason ?? 'нет адаптера'}`,
      )
    }

    const config = command.config ?? {}
    const secretField = provider.configFields.find(
      (field) => field.secret && config[field.name] !== undefined,
    )

    if (secretField !== undefined) {
      return fail(
        'validation',
        `Секретное поле ${secretField.name} нельзя передавать в сообщении`,
      )
    }

    const record = this.createRunningRecord({
      invocationId,
      providerId,
      conversationId,
      ...(clientRequestId === undefined ? {} : { clientRequestId }),
      requestFingerprint,
      sessionId: this.normalizeSessionId(command.sessionId),
    })

    this.invocations.set(record.id, record)
    if (clientRequestId !== undefined) {
      this.clientRequestIds.set(clientRequestId, record)
    }
    this.publishToInvocation(record, 'message.accepted', {
      text: command.message,
    })
    void this.runInvocation(record, command, provider, adapter, config)
    this.pruneRetainedInvocations(record.id)
    return this.toView(record)
  }

  /** Отправляет сообщение и ждёт итог, не прерывая вызов закрытием транспорта. */
  async send(command: SendAgentMessageCommand): Promise<AgentMessageResult> {
    const invocation = this.start(command)
    return this.requireRecord(invocation.id).completion.promise
  }

  /** Возвращает публичный снимок вызова для повторного подключения и API. */
  getInvocation(invocationId: string): AgentMessageInvocation | undefined {
    const record = this.invocations.get(invocationId)
    return record === undefined ? undefined : this.toView(record)
  }

  /** Возвращает снимки вызовов, отфильтрованные по диалогу или активности. */
  listInvocations(
    filter: {
      readonly conversationId?: string
      readonly activeOnly?: boolean
      readonly limit?: number
    } = {},
  ): readonly AgentMessageInvocation[] {
    const limit = Math.max(1, Math.min(filter.limit ?? 50, 200))

    return [...this.invocations.values()]
      .filter(
        (record) =>
          (filter.conversationId === undefined ||
            record.conversationId === filter.conversationId) &&
          (filter.activeOnly !== true || record.status === 'running'),
      )
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, limit)
      .map((record) => this.toView(record))
  }

  /** Подписывает транспорт на события вызова с дозагрузкой хвоста по sequence. */
  async *subscribe(
    invocationId: string,
    options: AgentMessageSubscriptionOptions = {},
  ): AsyncGenerator<AgentActivityEvent> {
    const record = this.requireRecord(invocationId)
    const afterSequence = Math.max(0, options.afterSequence ?? 0)
    const replay = record.events
      .filter((event) => event.sequence > afterSequence)
      .map((event) => structuredClone(event))

    const queue: AgentActivityEvent[] = []
    let wake: (() => void) | undefined
    const unsubscribe = this.subscribeRecord(record, (event) => {
      queue.push(structuredClone(event))
      wake?.()
      wake = undefined
    })

    const closeSignal = options.closeSignal
    const onClose = (): void => {
      wake?.()
      wake = undefined
    }

    closeSignal?.addEventListener('abort', onClose, { once: true })

    try {
      for (const event of replay) {
        if (closeSignal?.aborted === true) {
          return
        }
        yield event
        if (isTerminalMessageEvent(event)) {
          return
        }
      }

      if (record.status !== 'running' && queue.length === 0) {
        return
      }

      while (closeSignal?.aborted !== true) {
        const next = queue.shift()
        if (next !== undefined) {
          yield next
          if (isTerminalMessageEvent(next)) {
            return
          }
          continue
        }

        await new Promise<void>((resolve) => {
          wake = resolve
        })
      }
    } finally {
      unsubscribe()
      closeSignal?.removeEventListener('abort', onClose)
    }
  }

  /** Отменяет вызов только по явной команде, а не по разрыву соединения. */
  async cancel(invocationId: string): Promise<AgentMessageInvocation> {
    const record = this.requireRecord(invocationId)

    if (record.status !== 'running') {
      return this.toView(record)
    }

    record.cancelRequested = true
    const handle = record.handle
    if (handle !== undefined) {
      try {
        await handle.cancel()
      } catch (error) {
        console.error('Ошибка отмены сообщения агенту', error)
      }
    }

    await record.completion.promise
    return this.toView(record)
  }

  /** Останавливает активные вызовы при явном завершении процесса сервера. */
  async close(): Promise<void> {
    if (this.closing) {
      return
    }

    this.closing = true
    const active = [...this.invocations.values()].filter(
      (record) => record.status === 'running',
    )

    await Promise.allSettled(
      active.map(async (record) => {
        record.cancelRequested = true
        try {
          await record.handle?.cancel()
        } catch (error) {
          console.error('Ошибка отмены сообщения при остановке ядра', error)
        }
      }),
    )
    await Promise.allSettled(active.map((record) => record.completion.promise))
  }

  /** Создаёт запись активного вызова с ожиданием итогового результата. */
  private createRunningRecord(input: {
    readonly invocationId: string
    readonly providerId: string
    readonly conversationId: string
    readonly clientRequestId?: string
    readonly requestFingerprint: string
    readonly sessionId?: string
  }): MessageInvocationRecord {
    const timestamp = new Date().toISOString()
    return {
      id: input.invocationId,
      ...(input.clientRequestId === undefined
        ? {}
        : { clientRequestId: input.clientRequestId }),
      requestFingerprint: input.requestFingerprint,
      providerId: input.providerId,
      conversationId: input.conversationId,
      ...(input.sessionId === undefined ? {} : { sessionId: input.sessionId }),
      status: 'running',
      createdAt: timestamp,
      updatedAt: timestamp,
      events: [],
      listeners: new Set(),
      completion: createDeferred(),
      cancelRequested: false,
    }
  }

  /** Создаёт терминальный снимок ошибки запуска и публикует событие отказа. */
  private failInvocation(
    input: {
      readonly providerId: string
      readonly conversationId: string
      readonly clientRequestId?: string
      readonly invocationId?: string
      readonly requestFingerprint?: string
      readonly error: AgentError
    },
    remember = false,
  ): MessageInvocationRecord {
    const timestamp = new Date().toISOString()
    const id = input.invocationId ?? this.createId()
    const record: MessageInvocationRecord = {
      id,
      ...(input.clientRequestId === undefined
        ? {}
        : { clientRequestId: input.clientRequestId }),
      requestFingerprint: input.requestFingerprint ?? id,
      providerId: input.providerId,
      conversationId: input.conversationId,
      status: 'failed',
      error: input.error,
      createdAt: timestamp,
      updatedAt: timestamp,
      events: [],
      listeners: new Set(),
      completion: createDeferred(),
      cancelRequested: false,
    }

    this.invocations.set(record.id, record)
    if (input.clientRequestId !== undefined && remember) {
      this.clientRequestIds.set(input.clientRequestId, record)
    }

    this.publishToInvocation(record, 'message.failed', {
      code: input.error.code,
      message: input.error.message,
      ...(input.error.diagnostic === undefined
        ? {}
        : { diagnostic: input.error.diagnostic }),
    })
    record.completion.resolve({
      status: 'failed',
      providerId: record.providerId,
      conversationId: record.conversationId,
      invocationId: record.id,
      error: input.error,
    })
    this.pruneRetainedInvocations(record.id)
    return record
  }

  /** Исполняет вызов через адаптер и завершает его независимо от подписчиков. */
  private async runInvocation(
    record: MessageInvocationRecord,
    command: SendAgentMessageCommand,
    provider: AgentProvider,
    adapter: AgentAdapter,
    config: Readonly<Record<string, AgentJsonValue>>,
  ): Promise<void> {
    let content = ''
    let sessionId = record.sessionId

    try {
      const handle = await adapter.execute(
        {
          turnId: record.id,
          providerId: provider.id,
          prompt: command.message,
          ...(sessionId === undefined ? {} : { sessionId }),
          config,
          ...(command.debugRequests === undefined
            ? {}
            : { debugRequests: command.debugRequests }),
        },
        {
          emit: (event) => {
            const nextSessionId = this.publishAdapterEvent(record, event)

            if (nextSessionId !== undefined) {
              sessionId = nextSessionId
              record.sessionId = nextSessionId
            }
            if (event.type === 'assistant_message') {
              content = event.text
            }
          },
        },
      )

      record.handle = handle
      if (record.cancelRequested || this.closing) {
        try {
          await handle.cancel()
        } catch (error) {
          console.error('Ошибка отмены запущенного вызова агенту', error)
        }
      }

      const turnResult = await handle.completion
      const result = agentMessageResultFromTurn(turnResult, {
        providerId: record.providerId,
        conversationId: record.conversationId,
        invocationId: record.id,
        content,
        ...(sessionId === undefined ? {} : { sessionId }),
      })

      this.finishInvocation(record, result)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Не удалось запустить агента'

      const result: AgentMessageResult = {
        status: record.cancelRequested ? 'cancelled' : 'failed',
        providerId: record.providerId,
        conversationId: record.conversationId,
        invocationId: record.id,
        error: {
          code: record.cancelRequested ? 'cancelled' : 'adapter_error',
          message: record.cancelRequested ? 'Выполнение отменено' : message,
          ...(error instanceof Error && error.stack !== undefined
            ? { diagnostic: error.stack }
            : {}),
        },
      }

      this.finishInvocation(record, result)
    }
  }

  /** Переводит вызов в терминальное состояние и публикует итоговое событие. */
  private finishInvocation(
    record: MessageInvocationRecord,
    result: AgentMessageResult,
  ): void {
    record.status = result.status
    record.completion.resolve(result)

    if (result.status === 'succeeded') {
      record.result = result.content
      if (result.sessionId !== undefined) {
        record.sessionId = result.sessionId
      }
      this.publishToInvocation(record, 'message.completed', {
        content: result.content,
        ...(result.sessionId === undefined
          ? {}
          : { sessionId: result.sessionId }),
      })
    } else {
      record.error = result.error
      this.publishToInvocation(record, 'message.failed', {
        code: result.error.code,
        message: result.error.message,
        ...(result.error.diagnostic === undefined
          ? {}
          : { diagnostic: result.error.diagnostic }),
      })
    }

    this.pruneRetainedInvocations(record.id)
  }

  /** Публикует событие вызова в общую шину и ограниченный журнал подписчиков. */
  private publishToInvocation(
    record: MessageInvocationRecord,
    type: AgentActivityEventType,
    payload: AgentJsonValue,
    context: {
      readonly turnId?: string
      readonly itemId?: string
      readonly itemType?: string
    } = {},
  ): AgentActivityEvent {
    const event = this.activity.publish({
      source: 'message',
      type,
      providerId: record.providerId,
      conversationId: record.conversationId,
      invocationId: record.id,
      turnId: context.turnId ?? record.id,
      ...(context.itemId === undefined ? {} : { itemId: context.itemId }),
      ...(context.itemType === undefined ? {} : { itemType: context.itemType }),
      payload: this.boundJson(payload),
    })

    record.updatedAt = event.createdAt
    record.events.push(event)
    if (record.events.length > this.maxEventsPerInvocation) {
      record.events.splice(
        0,
        record.events.length - this.maxEventsPerInvocation,
      )
    }
    for (const listener of record.listeners) {
      try {
        listener(event)
      } catch (error) {
        console.error('Ошибка записи события сообщения в транспорт', error)
      }
    }

    return event
  }

  /** Переводит событие адаптера в публичное событие с границами хода и элемента. */
  private publishAdapterEvent(
    record: MessageInvocationRecord,
    event: AgentAdapterEvent,
  ): string | undefined {
    const publish = (
      type: AgentActivityEventType,
      payload: AgentJsonValue,
      context?: {
        readonly turnId?: string
        readonly itemId?: string
        readonly itemType?: string
      },
    ): void => {
      this.publishToInvocation(record, type, payload, context ?? {})
    }

    switch (event.type) {
      case 'turn_started':
        publish(
          'turn.started',
          event.status === undefined ? {} : { status: event.status },
          { turnId: event.turnId },
        )
        return undefined
      case 'turn_completed':
        publish(
          'turn.completed',
          { status: event.status },
          { turnId: event.turnId },
        )
        return undefined
      case 'assistant_delta':
        publish(
          'item.delta',
          { text: event.text },
          {
            ...(event.turnId === undefined ? {} : { turnId: event.turnId }),
            itemId: event.itemId ?? 'assistant-message',
            itemType: event.itemType ?? 'agentMessage',
          },
        )
        return undefined
      case 'assistant_message':
        publish(
          'item.completed',
          { text: event.text },
          {
            ...(event.turnId === undefined ? {} : { turnId: event.turnId }),
            itemId: event.itemId ?? 'assistant-message',
            itemType: event.itemType ?? 'agentMessage',
          },
        )
        return undefined
      case 'tool_call':
        publish(
          'item.started',
          { name: event.name, input: event.input },
          {
            ...(event.turnId === undefined ? {} : { turnId: event.turnId }),
            itemId: event.toolCallId,
            itemType: event.itemType ?? event.name,
          },
        )
        return undefined
      case 'tool_result':
        publish(
          'item.completed',
          { output: event.output, isError: event.isError },
          {
            ...(event.turnId === undefined ? {} : { turnId: event.turnId }),
            itemId: event.toolCallId,
            itemType: event.itemType ?? 'tool',
          },
        )
        return undefined
      case 'approval_requested':
        publish(
          'interaction.requested',
          {
            kind: 'approval',
            requestId: event.requestId,
            title: event.title,
            details: event.details,
          },
          event.turnId === undefined ? {} : { turnId: event.turnId },
        )
        return undefined
      case 'input_requested':
        publish(
          'interaction.requested',
          {
            kind: 'input',
            requestId: event.requestId,
            prompt: event.prompt,
          },
          event.turnId === undefined ? {} : { turnId: event.turnId },
        )
        return undefined
      case 'token_usage':
        publish('token.usage', agentTokenUsagePayload(event), {
          turnId: event.turnId ?? record.id,
        })
        return undefined
      case 'session_changed':
        publish('session.changed', { sessionId: event.sessionId })
        return event.sessionId
      case 'progress':
        publish('progress', { message: event.message })
        return undefined
      case 'warning':
        publish('warning', { message: event.message })
        return undefined
    }
  }

  /** Подписывает внутренний обработчик без раскрытия записи вызова наружу. */
  private subscribeRecord(
    record: MessageInvocationRecord,
    listener: (event: AgentActivityEvent) => void,
  ): () => void {
    record.listeners.add(listener)
    return () => record.listeners.delete(listener)
  }

  /** Находит запись вызова или сообщает нормализованную ошибку not_found. */
  private requireRecord(invocationId: string): MessageInvocationRecord {
    const record = this.invocations.get(invocationId)
    if (record === undefined) {
      throw new AgentMessageRuntimeError(
        'not_found',
        `Вызов сообщения ${invocationId} не найден`,
      )
    }
    return record
  }

  /** Ограничивает число завершённых вызовов, сохраняя активные и новый. */
  private pruneRetainedInvocations(protectedId?: string): void {
    const terminal = [...this.invocations.values()]
      .filter(
        (record) => record.status !== 'running' && record.id !== protectedId,
      )
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt))

    if (terminal.length <= this.maxRetainedInvocations) {
      return
    }

    for (const record of terminal.slice(
      0,
      terminal.length - this.maxRetainedInvocations,
    )) {
      this.invocations.delete(record.id)
      if (
        record.clientRequestId !== undefined &&
        this.clientRequestIds.get(record.clientRequestId)?.id === record.id
      ) {
        this.clientRequestIds.delete(record.clientRequestId)
      }
    }
  }

  /** Строит публичный снимок вызова без внутренних подписчиков и процессов. */
  private toView(record: MessageInvocationRecord): AgentMessageInvocation {
    return {
      id: record.id,
      ...(record.clientRequestId === undefined
        ? {}
        : { clientRequestId: record.clientRequestId }),
      providerId: record.providerId,
      conversationId: record.conversationId,
      status: record.status,
      ...(record.sessionId === undefined
        ? {}
        : { sessionId: record.sessionId }),
      ...(record.result === undefined ? {} : { result: record.result }),
      ...(record.error === undefined ? {} : { error: record.error }),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    }
  }

  /** Сравнивает повтор команды по содержимому сообщения и его параметрам. */
  private createRequestFingerprint(
    providerId: string,
    command: SendAgentMessageCommand,
  ): string {
    return JSON.stringify({
      providerId,
      conversationId: command.conversationId?.trim() ?? null,
      message: command.message,
      sessionId: this.normalizeSessionId(command.sessionId) ?? null,
      config: command.config ?? {},
      debugRequests: command.debugRequests ?? null,
    })
  }

  /** Убирает пустой или слишком длинный клиентский ключ идемпотентности. */
  private normalizeClientRequestId(
    value: string | undefined,
  ): string | undefined {
    const normalized = value?.trim()
    if (normalized === undefined || normalized.length === 0) {
      return undefined
    }
    return normalized.slice(0, 128)
  }

  /** Ограничивает полезную нагрузку события, сохраняя валидный JSON. */
  private boundJson(value: AgentJsonValue): AgentJsonValue {
    const serialized = JSON.stringify(value)
    if (serialized.length <= this.maxEventPayloadChars) {
      return value
    }
    return {
      truncated: true,
      preview: serialized.slice(0, Math.max(0, this.maxEventPayloadChars - 48)),
    }
  }

  /** Не передаёт в адаптер пустой идентификатор сессии как продолжение треда. */
  private normalizeSessionId(value: string | undefined): string | undefined {
    return value?.trim() || undefined
  }
}

/** Определяет терминальное событие, после которого наблюдение завершается. */
function isTerminalMessageEvent(event: AgentActivityEvent): boolean {
  return event.type === 'message.completed' || event.type === 'message.failed'
}
