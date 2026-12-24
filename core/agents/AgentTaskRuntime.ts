import { createHash, randomUUID } from 'node:crypto'

import type { AgentActivityBus } from './AgentActivityBus'
import { AgentRegistry } from './AgentRegistry'
import type {
  AgentAdapterEvent,
  AgentError,
  AgentEventSubscriptionOptions,
  AgentJsonValue,
  AgentMessage,
  AgentTask,
  AgentTaskEvent,
  AgentTaskEventType,
  AgentTaskStatus,
  AgentTurn,
  AgentTurnHandle,
  AgentTurnResult,
  AgentTurnStatus,
  CancelAgentTaskCommand,
  ContinueAgentTaskCommand,
  CreateAgentTaskCommand,
  RespondAgentRequestCommand,
} from './contracts'
import { agentTokenUsagePayload } from './messageContracts'
import {
  createEmptyAgentTaskState,
  MemoryAgentTaskStore,
  type AgentCommandReceipt,
  type AgentTaskState,
  type AgentTaskStore,
  type PendingAgentRequest,
} from './TaskStore'

/** Пределы и зависимости, которые задают поведение runtime на конкретном ядре. */
export interface AgentTaskRuntimeOptions {
  readonly store?: AgentTaskStore
  readonly registry?: AgentRegistry
  /** Общая шина активности: расход токенов идёт туда без записи в журнал задач. */
  readonly activity?: AgentActivityBus
  readonly now?: () => Date
  readonly createId?: () => string
  readonly maxInputChars?: number
  readonly maxEventPayloadChars?: number
  readonly maxEventsPerTask?: number
  readonly maxMessagesPerTask?: number
  readonly maxActiveTurns?: number
  readonly maxActiveTurnsPerProvider?: number
  readonly maxQueuedTurns?: number
  readonly turnTimeoutMs?: number
  readonly logError?: (message: string, error: unknown) => void
}

interface ActiveTurn {
  readonly taskId: string
  readonly providerId: string
  readonly done: Promise<void>
  readonly resolveDone: () => void
  handle?: AgentTurnHandle
  cancelRequested: boolean
  forcedResult?: AgentTurnResult
  timer?: NodeJS.Timeout
}

/** Владеет очередью, состояниями, отменой и журналом всех задач агентов. */
export class AgentTaskRuntime {
  readonly registry: AgentRegistry
  private readonly activity?: AgentActivityBus
  private readonly store: AgentTaskStore
  private readonly now: () => Date
  private readonly createId: () => string
  private readonly maxInputChars: number
  private readonly maxEventPayloadChars: number
  private readonly maxEventsPerTask: number
  private readonly maxMessagesPerTask: number
  private readonly maxActiveTurns: number
  private readonly maxActiveTurnsPerProvider: number
  private readonly maxQueuedTurns: number
  private readonly turnTimeoutMs?: number
  private readonly logError: (message: string, error: unknown) => void
  private readonly listeners = new Set<(event: AgentTaskEvent) => void>()
  private readonly activeTurns = new Map<string, ActiveTurn>()
  private readonly queuedTurns: string[] = []
  private state: AgentTaskState = createEmptyAgentTaskState()
  private started = false
  private startPromise: Promise<void> | undefined
  private closing = false
  private scheduling = false
  private persistenceTail: Promise<void> = Promise.resolve()

  /** Создаёт остановленный runtime; чтение снимка начинается только в start. */
  constructor(options: AgentTaskRuntimeOptions = {}) {
    this.registry = options.registry ?? new AgentRegistry()
    this.activity = options.activity
    this.store = options.store ?? new MemoryAgentTaskStore()
    this.now = options.now ?? (() => new Date())
    this.createId = options.createId ?? randomUUID
    this.maxInputChars = options.maxInputChars ?? 64_000
    this.maxEventPayloadChars = options.maxEventPayloadChars ?? 64_000
    this.maxEventsPerTask = options.maxEventsPerTask ?? 2_000
    this.maxMessagesPerTask = options.maxMessagesPerTask ?? 200
    this.maxActiveTurns = options.maxActiveTurns ?? 4
    this.maxActiveTurnsPerProvider = options.maxActiveTurnsPerProvider ?? 2
    this.maxQueuedTurns = options.maxQueuedTurns ?? 1_000
    this.turnTimeoutMs = options.turnTimeoutMs
    this.logError =
      options.logError ?? ((message, error) => console.error(message, error))
  }

  /** Загружает снимок и явно прерывает незавершённые ходы после рестарта ядра. */
  async start(): Promise<void> {
    if (this.started) {
      return
    }

    if (this.startPromise !== undefined) {
      await this.startPromise
      return
    }

    this.startPromise = this.loadAndRecover()
    await this.startPromise
  }

  /** Возвращает копии задач, отфильтрованные без раскрытия внутренних ссылок. */
  listTasks(
    filter: {
      readonly status?: AgentTaskStatus
      readonly providerId?: string
      readonly limit?: number
    } = {},
  ): readonly AgentTask[] {
    const limit = Math.max(1, Math.min(filter.limit ?? 100, 1_000))
    return this.state.tasks
      .filter(
        (task) =>
          (filter.status === undefined || task.status === filter.status) &&
          (filter.providerId === undefined ||
            task.providerId === filter.providerId),
      )
      .slice()
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, limit)
      .map((task) => structuredClone(task))
  }

  /** Возвращает актуальный снимок одной задачи либо undefined для неизвестного id. */
  getTask(taskId: string): AgentTask | undefined {
    const task = this.findTask(taskId)
    return task === undefined ? undefined : structuredClone(task)
  }

  /** Возвращает сохранённый хвост журнала для первичного заполнения API-клиента. */
  listEvents(
    taskId: string | undefined,
    afterSequence = 0,
    limit = 1_000,
  ): readonly AgentTaskEvent[] {
    const safeLimit = Math.max(1, Math.min(limit, 5_000))
    return this.state.events
      .filter(
        (event) =>
          event.sequence > afterSequence &&
          (taskId === undefined || event.taskId === taskId),
      )
      .slice(0, safeLimit)
      .map((event) => structuredClone(event))
  }

  /** Создаёт задачу и ставит первый ход в единую очередь runtime. */
  async createTask(command: CreateAgentTaskCommand): Promise<AgentTask> {
    await this.start()
    this.assertOpen()
    this.assertClientRequestId(command.clientRequestId)
    const duplicate = this.resolveDuplicate(command.clientRequestId, 'create', {
      actor: command.actor,
      config: command.config ?? {},
      prompt: command.prompt,
      providerId: command.providerId,
      title: command.title,
    })

    if (duplicate !== undefined) {
      return duplicate
    }

    const prompt = this.validatePrompt(command.prompt)
    const config = this.validateConfig(command.config ?? {})
    const provider = this.registry.getProvider(command.providerId)
    const adapter =
      provider === undefined
        ? undefined
        : this.registry.getAdapter(provider.adapterId)

    if (
      provider === undefined ||
      !provider.available ||
      adapter === undefined
    ) {
      throw this.fail(
        'provider_unavailable',
        provider === undefined
          ? `Провайдер ${command.providerId} не зарегистрирован`
          : `Провайдер ${command.providerId} недоступен: ${provider.unavailableReason ?? 'нет адаптера'}`,
      )
    }
    const secretField = provider.configFields.find(
      (field) => field.secret && config[field.name] !== undefined,
    )

    if (secretField !== undefined) {
      throw this.fail(
        'validation',
        `Секретное поле ${secretField.name} нельзя передавать в конфигурации задачи`,
      )
    }

    this.assertQueueCapacity()
    const timestamp = this.timestamp()
    const taskId = this.createId()
    const turnId = this.createId()
    const message: AgentMessage = {
      id: this.createId(),
      role: 'user',
      text: prompt,
      createdAt: timestamp,
    }

    const turn: AgentTurn = {
      id: turnId,
      input: prompt,
      status: 'queued',
      attempt: 1,
      createdAt: timestamp,
    }

    const task: AgentTask = {
      id: taskId,
      providerId: provider.id,
      adapterId: provider.adapterId,
      title: this.createTitle(command.title, prompt),
      initiator: structuredClone(command.actor),
      visibility: command.actor.kind === 'agent' ? 'agent' : 'local',
      status: 'queued',
      config,
      turns: [turn],
      messages: [message],
      createdAt: timestamp,
      updatedAt: timestamp,
    }

    this.state = { ...this.state, tasks: [...this.state.tasks, task] }
    this.queuedTurns.push(turnId)
    this.emit(task.id, turn.id, 'task.created', { status: task.status })
    this.emit(task.id, turn.id, 'message.added', {
      messageId: message.id,
      role: message.role,
      text: message.text,
    })
    this.emit(task.id, turn.id, 'turn.status_changed', {
      status: turn.status,
      attempt: turn.attempt,
    })
    this.recordCommand(command.clientRequestId, 'create', taskId, {
      actor: command.actor,
      config,
      prompt,
      providerId: provider.id,
      title: command.title,
    })
    await this.persist()
    this.schedule()
    return this.requireTask(taskId)
  }

  /** Добавляет продолжение в очередь того же потока без параллельного запуска. */
  async continueTask(command: ContinueAgentTaskCommand): Promise<AgentTask> {
    await this.start()
    this.assertOpen()
    this.assertClientRequestId(command.clientRequestId)
    const duplicate = this.resolveDuplicate(
      command.clientRequestId,
      'continue',
      { actor: command.actor, prompt: command.prompt, taskId: command.taskId },
    )

    if (duplicate !== undefined) {
      return duplicate
    }

    const prompt = this.validatePrompt(command.prompt)
    const task = this.requireTask(command.taskId)
    const provider = this.registry.getProvider(task.providerId)
    if (provider?.available !== true || !provider.capabilities.continuation) {
      throw this.fail(
        'unsupported_action',
        'Провайдер задачи не поддерживает продолжение сессии',
      )
    }
    if (task.status === 'waiting_approval' || task.status === 'waiting_input') {
      throw this.fail(
        'invalid_state',
        'Сначала ответьте на ожидающий запрос агента',
      )
    }
    if (task.turns.some((turn) => turn.status === 'queued')) {
      throw this.fail(
        'limit_exceeded',
        'Для задачи уже ожидает выполнения следующий ход',
      )
    }
    this.assertQueueCapacity()

    const timestamp = this.timestamp()
    const turnId = this.createId()
    const message: AgentMessage = {
      id: this.createId(),
      role: 'user',
      text: prompt,
      createdAt: timestamp,
    }

    const turn: AgentTurn = {
      id: turnId,
      input: prompt,
      status: 'queued',
      attempt: 1,
      createdAt: timestamp,
    }

    const updatedTask: AgentTask = {
      ...task,
      status: this.isTerminalTask(task.status) ? 'queued' : task.status,
      turns: [...task.turns, turn],
      messages: this.appendMessage(task.messages, message),
      updatedAt: timestamp,
    }

    this.replaceTask(updatedTask)
    this.queuedTurns.push(turnId)

    if (this.isTerminalTask(task.status)) {
      this.emit(task.id, undefined, 'task.status_changed', {
        status: updatedTask.status,
      })
    }
    this.emit(task.id, turn.id, 'message.added', {
      messageId: message.id,
      role: message.role,
      text: message.text,
    })
    this.emit(task.id, turn.id, 'turn.status_changed', { status: 'queued' })
    this.recordCommand(command.clientRequestId, 'continue', task.id, {
      actor: command.actor,
      prompt,
      taskId: task.id,
    })
    await this.persist()
    this.schedule()
    return this.requireTask(task.id)
  }

  /** Отменяет ожидающий ход сразу, а активный только после подтверждения адаптера. */
  async cancelTask(command: CancelAgentTaskCommand): Promise<AgentTask> {
    await this.start()
    this.assertOpen()
    this.assertClientRequestId(command.clientRequestId)
    const duplicate = this.resolveDuplicate(command.clientRequestId, 'cancel', {
      actor: command.actor,
      taskId: command.taskId,
    })

    if (duplicate !== undefined) {
      return duplicate
    }

    const task = this.requireTask(command.taskId)
    if (this.isTerminalTask(task.status)) {
      this.recordCommand(command.clientRequestId, 'cancel', task.id, {
        actor: command.actor,
        taskId: task.id,
      })
      await this.persist()
      return task
    }

    const queuedIds = task.turns
      .filter((turn) => turn.status === 'queued')
      .map((turn) => turn.id)

    for (const turnId of queuedIds) {
      this.removeFromQueue(turnId)
      this.transitionTurn(turnId, 'cancelled', {
        error: this.agentError('cancelled', 'Задача отменена'),
      })
    }

    const active = task.turns
      .map((turn) => turn.id)
      .map((turnId) => this.activeTurns.get(turnId))
      .find((turn): turn is ActiveTurn => turn !== undefined)

    if (active !== undefined) {
      active.cancelRequested = true
      const handle = active.handle
      if (handle !== undefined) {
        try {
          await handle.cancel()
          this.finishTurn(active, { status: 'cancelled' })
        } catch (error) {
          this.finishTurn(active, {
            status: 'failed',
            error: this.normalizeError(error, 'adapter_error'),
          })
        }
      }
      await active.done
    } else if (queuedIds.length > 0) {
      this.finalizeTaskWithoutActiveTurn(task.id, {
        status: 'cancelled',
        error: this.agentError('cancelled', 'Задача отменена'),
      })
    }

    this.recordCommand(command.clientRequestId, 'cancel', task.id, {
      actor: command.actor,
      taskId: task.id,
    })
    await this.persist()
    this.schedule()
    return this.requireTask(task.id)
  }

  /** Передаёт ответ адаптеру и возвращает задачу в выполнение только после успеха. */
  async respondToRequest(
    command: RespondAgentRequestCommand,
  ): Promise<AgentTask> {
    await this.start()
    this.assertOpen()
    this.assertClientRequestId(command.clientRequestId)
    const duplicate = this.resolveDuplicate(
      command.clientRequestId,
      'respond',
      {
        actor: command.actor,
        requestId: command.requestId,
        response: command.response,
        taskId: command.taskId,
      },
    )

    if (duplicate !== undefined) {
      return duplicate
    }

    const pending = this.state.pendingRequests.find(
      (request) =>
        request.taskId === command.taskId &&
        request.requestId === command.requestId,
    )

    if (pending === undefined) {
      throw this.fail('not_found', 'Запрос агента уже неактуален')
    }
    const active = this.activeTurns.get(pending.turnId)
    if (active?.handle === undefined) {
      throw this.fail('invalid_state', 'Ход с запросом уже завершён')
    }

    await active.handle.respond(pending.requestId, command.response)
    this.state = {
      ...this.state,
      pendingRequests: this.state.pendingRequests.filter(
        (request) => request !== pending,
      ),
    }
    this.transitionTask(pending.taskId, 'running')
    this.transitionTurn(pending.turnId, 'running')
    this.recordCommand(command.clientRequestId, 'respond', pending.taskId, {
      actor: command.actor,
      requestId: command.requestId,
      response: command.response,
      taskId: pending.taskId,
    })
    await this.persist()
    return this.requireTask(pending.taskId)
  }

  /** Возвращает подписку с восстановлением хвоста по sequence и без дублей. */
  async *subscribe(
    options: AgentEventSubscriptionOptions = {},
  ): AsyncGenerator<AgentTaskEvent> {
    await this.start()
    this.assertOpen()
    const boundary = this.state.lastSequence
    const queue: AgentTaskEvent[] = []
    let wake: (() => void) | undefined
    const unsubscribe = this.subscribeToEvents((event) => {
      if (options.taskId !== undefined && event.taskId !== options.taskId) {
        return
      }

      queue.push(event)
      wake?.()
      wake = undefined
    })

    const replay = this.state.events.filter(
      (event) =>
        event.sequence <= boundary &&
        event.sequence > (options.afterSequence ?? 0) &&
        (options.taskId === undefined || event.taskId === options.taskId),
    )

    try {
      for (const event of replay) {
        yield structuredClone(event)
      }

      while (true) {
        const next = queue.shift()
        if (next !== undefined) {
          yield structuredClone(next)
          continue
        }

        await new Promise<void>((resolve) => {
          wake = resolve
        })
      }
    } finally {
      unsubscribe()
    }
  }

  /** Останавливает очередь, просит адаптеры отменить ходы и сохраняет финальный снимок. */
  async close(): Promise<void> {
    if (!this.started || this.closing) {
      await this.persistenceTail.catch(() => undefined)
      return
    }

    this.closing = true
    for (const turnId of [...this.queuedTurns]) {
      this.removeFromQueue(turnId)
      this.transitionTurn(turnId, 'interrupted', {
        error: this.agentError(
          'interrupted',
          'Ядро остановлено до запуска хода',
        ),
      })
      const location = this.findTurn(turnId)
      if (location !== undefined) {
        this.finalizeTaskWithoutActiveTurn(location.task.id, {
          status: 'interrupted',
          error: this.agentError('interrupted', 'Ядро остановлено'),
        })
      }
    }

    await Promise.allSettled(
      [...this.activeTurns.values()].map(async (active) => {
        active.cancelRequested = true
        active.forcedResult = { status: 'interrupted' }
        const cancellation = active.handle?.cancel().catch((error: unknown) => {
          this.logError('Ошибка остановки хода агента', error)
        })

        this.finishTurn(active, active.forcedResult)
        await cancellation
        await active.done
      }),
    )
    await this.persist()
    await this.persistenceTail
  }

  /** Подписывает GraphQL и внутренние инструменты на уже нормализованные события. */
  subscribeToEvents(listener: (event: AgentTaskEvent) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Читает снимок и превращает незавершённые операции прошлого процесса в interrupted. */
  private async loadAndRecover(): Promise<void> {
    this.state = await this.store.load()
    const interruptedTaskIds = this.state.tasks
      .filter((task) => !this.isTerminalTask(task.status))
      .map((task) => task.id)

    const recoveredAt = this.timestamp()
    const tasks = this.state.tasks.map((task) => {
      if (this.isTerminalTask(task.status)) {
        return task
      }

      const error = this.agentError(
        'interrupted',
        'Выполнение прервано рестартом ядра',
      )

      const turns = task.turns.map((turn) =>
        this.isTerminalTurn(turn.status)
          ? turn
          : {
              ...turn,
              status: 'interrupted' as const,
              completedAt: recoveredAt,
              error,
            },
      )

      return {
        ...task,
        status: 'interrupted' as const,
        activeTurnId: undefined,
        turns,
        error,
        updatedAt: recoveredAt,
      }
    })

    this.state = {
      ...this.state,
      tasks,
      pendingRequests: [],
    }

    for (const taskId of interruptedTaskIds) {
      this.emit(taskId, undefined, 'system.warning', {
        code: 'interrupted',
        message: 'После рестарта ядра незавершённая задача прервана',
      })
    }

    await this.persist()
    this.started = true
  }

  /** Запускает следующие ходы, укладываясь в общий и провайдерский лимиты. */
  private schedule(): void {
    if (this.scheduling || this.closing) {
      return
    }

    this.scheduling = true
    try {
      while (this.activeTurns.size < this.maxActiveTurns) {
        const queueIndex = this.queuedTurns.findIndex((turnId) => {
          const location = this.findTurn(turnId)
          if (location === undefined) {
            return true
          }

          const providerActive = [...this.activeTurns.values()].filter(
            (active) => active.providerId === location.task.providerId,
          ).length

          const taskActive = [...this.activeTurns.values()].some(
            (active) => active.taskId === location.task.id,
          )

          return providerActive < this.maxActiveTurnsPerProvider && !taskActive
        })

        if (queueIndex < 0) {
          return
        }

        const [turnId] = this.queuedTurns.splice(queueIndex, 1)
        if (turnId !== undefined) {
          void this.startTurn(turnId)
        }
      }
    } finally {
      this.scheduling = false
    }
  }

  /** Передаёт один ход адаптеру и гарантирует терминальное состояние при любом исходе. */
  private async startTurn(turnId: string): Promise<void> {
    const location = this.findTurn(turnId)
    if (location === undefined || this.closing) {
      return
    }

    const provider = this.registry.getProvider(location.task.providerId)
    const adapter =
      provider === undefined
        ? undefined
        : this.registry.getAdapter(provider.adapterId)

    if (adapter === undefined) {
      this.transitionTurn(turnId, 'failed', {
        error: this.agentError(
          'provider_unavailable',
          'Адаптер провайдера недоступен',
        ),
      })
      this.finalizeTaskWithoutActiveTurn(location.task.id, {
        status: 'failed',
        error: this.agentError(
          'provider_unavailable',
          'Адаптер провайдера недоступен',
        ),
      })
      await this.persist()
      return
    }

    let resolveDone: () => void = () => undefined
    const done = new Promise<void>((resolve) => {
      resolveDone = resolve
    })

    const active: ActiveTurn = {
      taskId: location.task.id,
      providerId: location.task.providerId,
      cancelRequested: false,
      done,
      resolveDone,
    }

    this.activeTurns.set(turnId, active)
    this.transitionTask(location.task.id, 'running')
    const runningTurn = this.transitionTurn(turnId, 'running', {
      startedAt: this.timestamp(),
    })

    this.replaceActiveTurn(location.task.id, turnId)
    if (this.turnTimeoutMs !== undefined) {
      active.timer = setTimeout(() => {
        void this.handleTurnTimeout(active, turnId)
      }, this.turnTimeoutMs)
      active.timer.unref()
    }
    await this.persist()

    try {
      const handle = await adapter.execute(
        {
          turnId,
          providerId: location.task.providerId,
          prompt: runningTurn.input,
          sessionId: location.task.sessionId,
          config: location.task.config,
        },
        {
          emit: (event) => this.handleAdapterEvent(active, event),
        },
      )

      if (this.activeTurns.get(turnId) !== active) {
        await handle.cancel().catch((error: unknown) => {
          this.logError('Ошибка отмены позднего запуска агента', error)
        })
        return
      }
      active.handle = handle

      if (active.cancelRequested) {
        void handle
          .cancel()
          .then(() => {
            this.finishTurn(active, { status: 'cancelled' })
          })
          .catch((error: unknown) => {
            this.finishTurn(active, {
              status: 'failed',
              error: this.normalizeError(error, 'adapter_error'),
            })
          })
      }

      void handle.completion
        .then((result) => this.finishTurn(active, result))
        .catch((error: unknown) => {
          this.finishTurn(active, {
            status: 'failed',
            error: this.normalizeError(error, 'adapter_error'),
          })
        })
    } catch (error) {
      this.finishTurn(active, {
        status: 'failed',
        error: this.normalizeError(error, 'adapter_error'),
      })
    }
  }

  /** Завершает зависший ход через отмену адаптера и сохраняет явную ошибку timeout. */
  private async handleTurnTimeout(
    active: ActiveTurn,
    turnId: string,
  ): Promise<void> {
    active.cancelRequested = true
    active.forcedResult = {
      status: 'failed',
      error: this.agentError('timeout', 'Истекло время выполнения хода', {
        turnId,
      }),
    }
    void active.handle?.cancel().catch((error: unknown) => {
      this.logError('Ошибка отмены зависшего хода агента', error)
    })
    this.finishTurn(active, active.forcedResult)
  }

  /** Фиксирует результат адаптера и запускает следующий разрешённый ход той же задачи. */
  private finishTurn(active: ActiveTurn, result: AgentTurnResult): void {
    const activeKey = [...this.activeTurns.entries()].find(
      ([, candidate]) => candidate === active,
    )?.[0]

    if (activeKey === undefined) {
      return
    }
    const finalResult = active.forcedResult ?? result

    this.activeTurns.delete(activeKey)
    if (active.timer !== undefined) {
      clearTimeout(active.timer)
    }
    this.state = {
      ...this.state,
      pendingRequests: this.state.pendingRequests.filter(
        (request) => request.turnId !== activeKey,
      ),
    }

    const status: AgentTurnStatus = finalResult.status
    const error =
      finalResult.status === 'failed'
        ? finalResult.error
        : finalResult.status === 'cancelled'
          ? this.agentError('cancelled', 'Выполнение отменено')
          : finalResult.status === 'interrupted'
            ? this.agentError('interrupted', 'Выполнение прервано')
            : undefined

    const task = this.requireTask(active.taskId)
    const hasQueuedTurn = task.turns.some((turn) => turn.status === 'queued')
    const nextTaskStatus: AgentTaskStatus =
      finalResult.status === 'succeeded' && hasQueuedTurn ? 'queued' : status

    this.transitionTask(active.taskId, nextTaskStatus, {
      error,
      result:
        finalResult.status === 'succeeded' ? finalResult.result : undefined,
    })
    this.transitionTurn(activeKey, status, {
      completedAt: this.timestamp(),
      error,
      result:
        finalResult.status === 'succeeded' ? finalResult.result : undefined,
    })

    const updatedTask = this.requireTask(active.taskId)
    if (
      finalResult.status === 'succeeded' &&
      finalResult.result !== undefined &&
      updatedTask.messages.at(-1)?.text !== finalResult.result
    ) {
      const message: AgentMessage = {
        id: this.createId(),
        role: 'assistant',
        text: this.clipText(finalResult.result),
        createdAt: this.timestamp(),
      }

      this.replaceTask({
        ...updatedTask,
        messages: this.appendMessage(updatedTask.messages, message),
        updatedAt: this.timestamp(),
      })
      this.emit(updatedTask.id, activeKey, 'message.added', {
        messageId: message.id,
        role: message.role,
        text: message.text,
      })
    }

    if (finalResult.status !== 'succeeded') {
      this.cancelQueuedTurns(active.taskId)
    }

    void this.queuePersist()
    active.resolveDone()
    this.schedule()
  }

  /** Преобразует событие адаптера в нормализованный журнал и допустимые переходы. */
  private handleAdapterEvent(
    active: ActiveTurn,
    event: AgentAdapterEvent,
  ): void {
    const current = [...this.activeTurns.values()].includes(active)
    if (!current) {
      return
    }

    const turnId = [...this.activeTurns.entries()].find(
      ([, candidate]) => candidate === active,
    )?.[0]

    if (turnId === undefined) {
      return
    }

    switch (event.type) {
      case 'turn_started':
      case 'turn_completed':
        return
      case 'assistant_delta':
        this.emit(active.taskId, turnId, 'assistant.delta', {
          text: this.clipText(event.text),
        })
        return
      case 'assistant_message':
        this.addAssistantMessage(active.taskId, turnId, event.text)
        return
      case 'tool_call':
        this.emit(active.taskId, turnId, 'tool.call', {
          input: this.clipJson(event.input),
          name: event.name,
          toolCallId: event.toolCallId,
        })
        return
      case 'tool_result':
        this.emit(active.taskId, turnId, 'tool.result', {
          isError: event.isError,
          output: this.clipJson(event.output),
          toolCallId: event.toolCallId,
        })
        return
      case 'approval_requested':
        this.waitForResponse(active, turnId, {
          requestId: event.requestId,
          taskId: active.taskId,
          turnId,
          kind: 'approval',
        })
        this.emit(active.taskId, turnId, 'approval.requested', {
          details: this.clipJson(event.details),
          requestId: event.requestId,
          title: this.clipText(event.title),
        })
        return
      case 'input_requested':
        this.waitForResponse(active, turnId, {
          requestId: event.requestId,
          taskId: active.taskId,
          turnId,
          kind: 'input',
        })
        this.emit(active.taskId, turnId, 'input.requested', {
          prompt: this.clipText(event.prompt),
          requestId: event.requestId,
        })
        return
      case 'token_usage':
        this.activity?.publish({
          source: 'task',
          type: 'token.usage',
          providerId: active.providerId,
          taskId: active.taskId,
          turnId,
          payload: agentTokenUsagePayload(event),
        })
        return
      case 'session_changed':
        this.setSessionId(active.taskId, event.sessionId)
        return
      case 'progress':
        this.emit(active.taskId, turnId, 'progress', {
          message: this.clipText(event.message),
        })
        return
      case 'warning':
        this.emit(active.taskId, turnId, 'system.warning', {
          message: this.clipText(event.message),
        })
    }
  }

  /** Переводит задачу и ход в ожидание ответа до передачи события клиенту. */
  private waitForResponse(
    active: ActiveTurn,
    turnId: string,
    request: PendingAgentRequest,
  ): void {
    const exists = this.state.pendingRequests.some(
      (candidate) => candidate.requestId === request.requestId,
    )

    if (exists) {
      return
    }

    this.state = {
      ...this.state,
      pendingRequests: [...this.state.pendingRequests, request],
    }
    const status =
      request.kind === 'approval' ? 'waiting_approval' : 'waiting_input'

    this.replaceActiveTurn(active.taskId, turnId)
    this.transitionTask(active.taskId, status)
    this.transitionTurn(turnId, status)
  }

  /** Применяет сообщение адаптера как каноническую реплику и событие журнала. */
  private addAssistantMessage(
    taskId: string,
    turnId: string,
    text: string,
  ): void {
    const message: AgentMessage = {
      id: this.createId(),
      role: 'assistant',
      text: this.clipText(text),
      createdAt: this.timestamp(),
    }

    const task = this.requireTask(taskId)
    this.replaceTask({
      ...task,
      messages: this.appendMessage(task.messages, message),
      result: message.text,
      updatedAt: message.createdAt,
    })
    this.emit(taskId, turnId, 'message.added', {
      messageId: message.id,
      role: message.role,
      text: message.text,
    })
  }

  /** Сохраняет идентификатор сессии, который адаптер вернёт при следующем ходе. */
  private setSessionId(taskId: string, sessionId: string): void {
    const task = this.requireTask(taskId)
    if (task.sessionId === sessionId) {
      return
    }
    this.replaceTask({ ...task, sessionId, updatedAt: this.timestamp() })
    this.emit(taskId, undefined, 'session.changed', { sessionId })
  }

  /** Отменяет все ещё не запущенные ходы после ошибки или отмены текущего хода. */
  private cancelQueuedTurns(taskId: string): void {
    const task = this.requireTask(taskId)
    for (const turn of task.turns) {
      if (turn.status !== 'queued') {
        continue
      }
      this.removeFromQueue(turn.id)
      this.transitionTurn(turn.id, 'cancelled', {
        error: this.agentError(
          'cancelled',
          'Отменено вслед за предыдущим ходом',
        ),
      })
    }
  }

  /** Переводит задачу без активного хода в окончательное состояние и публикует событие. */
  private finalizeTaskWithoutActiveTurn(
    taskId: string,
    outcome: {
      readonly status: 'cancelled' | 'failed' | 'interrupted'
      readonly error: AgentError
    },
  ): void {
    const task = this.requireTask(taskId)
    if (this.isTerminalTask(task.status)) {
      return
    }
    this.transitionTask(taskId, outcome.status, { error: outcome.error })
  }

  /** Меняет статус задачи только через проверку допустимого перехода. */
  private transitionTask(
    taskId: string,
    status: AgentTaskStatus,
    details: {
      readonly error?: AgentError
      readonly result?: string
      readonly at?: string
    } = {},
  ): AgentTask {
    const task = this.requireTask(taskId)
    if (task.status === status) {
      return task
    }
    if (!isAllowedTaskTransition(task.status, status)) {
      throw this.fail(
        'invalid_state',
        `Недопустимый переход задачи из ${task.status} в ${status}`,
      )
    }

    const updated: AgentTask = {
      ...task,
      status,
      error: details.error,
      activeTurnId: isActiveTaskStatus(status) ? task.activeTurnId : undefined,
      result:
        status === 'succeeded' ? (details.result ?? task.result) : task.result,
      updatedAt: details.at ?? this.timestamp(),
    }

    this.replaceTask(updated)
    this.emit(task.id, task.activeTurnId, 'task.status_changed', {
      error: this.errorJson(details.error),
      status,
    })
    return updated
  }

  /** Меняет статус хода атомарно и запрещает выход из терминального состояния. */
  private transitionTurn(
    turnId: string,
    status: AgentTurnStatus,
    details: {
      readonly completedAt?: string
      readonly error?: AgentError
      readonly result?: string
      readonly startedAt?: string
    } = {},
  ): AgentTurn {
    const location = this.findTurn(turnId)
    if (location === undefined) {
      throw this.fail('not_found', `Ход ${turnId} не найден`)
    }
    if (location.turn.status === status) {
      return location.turn
    }
    if (!isAllowedTurnTransition(location.turn.status, status)) {
      throw this.fail(
        'invalid_state',
        `Недопустимый переход хода из ${location.turn.status} в ${status}`,
      )
    }
    const updatedTurn: AgentTurn = {
      ...location.turn,
      status,
      startedAt: details.startedAt ?? location.turn.startedAt,
      completedAt: details.completedAt ?? location.turn.completedAt,
      result: details.result ?? location.turn.result,
      error: details.error,
    }

    const turns = location.task.turns.map((turn) =>
      turn.id === turnId ? updatedTurn : turn,
    )

    this.replaceTask({ ...location.task, turns, updatedAt: this.timestamp() })
    this.emit(location.task.id, turnId, 'turn.status_changed', {
      error: this.errorJson(details.error),
      status,
    })
    return updatedTurn
  }

  /** Запоминает активный ход в снимке для единообразного состояния API. */
  private replaceActiveTurn(taskId: string, turnId: string): void {
    const task = this.requireTask(taskId)
    const updated = {
      ...task,
      activeTurnId: turnId,
      updatedAt: this.timestamp(),
    }

    this.replaceTask(updated)
    this.emit(task.id, turnId, 'task.status_changed', {
      activeTurnId: turnId,
      status: updated.status,
    })
  }

  /** Добавляет нормализованное событие с монотонным sequence и ограничивает журнал. */
  private emit(
    taskId: string,
    turnId: string | undefined,
    type: AgentTaskEventType,
    payload: AgentJsonValue,
  ): AgentTaskEvent {
    const event: AgentTaskEvent = {
      id: this.createId(),
      sequence: this.state.lastSequence + 1,
      taskId,
      turnId,
      type,
      payload: this.clipJson(payload),
      createdAt: this.timestamp(),
    }

    const events = this.trimEvents([...this.state.events, event])
    this.state = {
      ...this.state,
      lastSequence: event.sequence,
      events,
    }
    for (const listener of this.listeners) {
      try {
        listener(structuredClone(event))
      } catch (error) {
        this.logError('Ошибка подписчика журнала задач', error)
      }
    }
    void this.queuePersist()
    return event
  }

  /** Удаляет самые старые события задачи, сохраняя последние и общий порядок. */
  private trimEvents(
    events: readonly AgentTaskEvent[],
  ): readonly AgentTaskEvent[] {
    const counts = new Map<string, number>()
    const keptReversed: AgentTaskEvent[] = []
    for (let index = events.length - 1; index >= 0; index -= 1) {
      const event = events[index]
      if (event === undefined) {
        continue
      }
      const count = counts.get(event.taskId) ?? 0
      if (count < this.maxEventsPerTask) {
        keptReversed.push(event)
        counts.set(event.taskId, count + 1)
      }
    }
    return keptReversed.reverse()
  }

  /** Проверяет повтор клиентской команды и не создаёт второй ход после обрыва. */
  private resolveDuplicate(
    requestId: string,
    kind: AgentCommandReceipt['kind'],
    payload: unknown,
  ): AgentTask | undefined {
    const receipt = this.state.commands.find(
      (command) => command.requestId === requestId,
    )

    if (receipt === undefined) {
      return undefined
    }
    const fingerprint = fingerprintPayload(payload)
    if (receipt.kind !== kind || receipt.fingerprint !== fingerprint) {
      throw this.fail(
        'idempotency_conflict',
        'Ключ запроса уже использован для другой команды',
      )
    }
    return this.requireTask(receipt.taskId)
  }

  /** Сохраняет ключ команды вместе с отпечатком входа для безопасного повтора. */
  private recordCommand(
    requestId: string,
    kind: AgentCommandReceipt['kind'],
    taskId: string,
    payload: unknown,
  ): void {
    const receipt: AgentCommandReceipt = {
      requestId,
      kind,
      taskId,
      fingerprint: fingerprintPayload(payload),
    }

    this.state = {
      ...this.state,
      commands: [...this.state.commands, receipt].slice(-10_000),
    }
  }

  /** Проверяет, что ход существует и ещё находится в очереди runtime. */
  private removeFromQueue(turnId: string): void {
    const index = this.queuedTurns.indexOf(turnId)
    if (index >= 0) {
      this.queuedTurns.splice(index, 1)
    }
  }

  /** Возвращает задачу и её ход по идентификатору хода. */
  private findTurn(
    turnId: string,
  ): { readonly task: AgentTask; readonly turn: AgentTurn } | undefined {
    for (const task of this.state.tasks) {
      const turn = task.turns.find((candidate) => candidate.id === turnId)
      if (turn !== undefined) {
        return { task, turn }
      }
    }
    return undefined
  }

  /** Находит внутреннюю задачу без копирования для атомарного обновления снимка. */
  private findTask(taskId: string): AgentTask | undefined {
    return this.state.tasks.find((task) => task.id === taskId)
  }

  /** Возвращает копию задачи или бросает нормализованную ошибку not_found. */
  private requireTask(taskId: string): AgentTask {
    const task = this.findTask(taskId)
    if (task === undefined) {
      throw this.fail('not_found', `Задача ${taskId} не найдена`)
    }
    return structuredClone(task)
  }

  /** Заменяет задачу целиком, сохраняя неизменяемость снимка. */
  private replaceTask(task: AgentTask): void {
    this.state = {
      ...this.state,
      tasks: this.state.tasks.map((candidate) =>
        candidate.id === task.id ? task : candidate,
      ),
    }
  }

  /** Ограничивает историю сообщений задачи, не меняя уже отправленный журнал. */
  private appendMessage(
    messages: readonly AgentMessage[],
    message: AgentMessage,
  ): readonly AgentMessage[] {
    return [...messages, message].slice(-this.maxMessagesPerTask)
  }

  /** Проверяет размер текста команды до создания задачи или хода. */
  private validatePrompt(prompt: string): string {
    if (prompt.trim().length === 0) {
      throw this.fail('validation', 'Текст задачи не может быть пустым')
    }
    if (prompt.length > this.maxInputChars) {
      throw this.fail(
        'input_too_large',
        `Текст превышает предел ${this.maxInputChars} символов`,
      )
    }
    return prompt
  }

  /** Не позволяет передать неограниченную или несериализуемую конфигурацию. */
  private validateConfig(
    config: Readonly<Record<string, AgentJsonValue>>,
  ): Readonly<Record<string, AgentJsonValue>> {
    const serialized = JSON.stringify(config)
    if (serialized === undefined) {
      throw this.fail('validation', 'Конфигурация не является JSON')
    }
    if (serialized.length > this.maxInputChars) {
      throw this.fail(
        'input_too_large',
        'Конфигурация задачи превышает допустимый размер',
      )
    }
    return structuredClone(config)
  }

  /** Требует непустой клиентский ключ для всех изменяющих команд. */
  private assertClientRequestId(requestId: string): void {
    if (requestId.trim().length === 0 || requestId.length > 200) {
      throw this.fail(
        'validation',
        'clientRequestId должен быть непустой строкой до 200 символов',
      )
    }
  }

  /** Не даёт очереди расти без ограничения при массовом API-вызове. */
  private assertQueueCapacity(): void {
    if (this.queuedTurns.length >= this.maxQueuedTurns) {
      throw this.fail('limit_exceeded', 'Очередь задач переполнена')
    }
  }

  /** Запрещает новые команды во время остановки ядра. */
  private assertOpen(): void {
    if (this.closing) {
      throw this.fail('invalid_state', 'Runtime задач уже остановлен')
    }
  }

  /** Формирует короткий заголовок задачи только из пользовательского текста. */
  private createTitle(title: string | undefined, prompt: string): string {
    const source = title?.trim() || prompt.trim().replace(/\s+/g, ' ')
    return this.clipText(source).slice(0, 120)
  }

  /** Обрезает строку для журнала, не разрывая Unicode-последовательность. */
  private clipText(value: string): string {
    if (value.length <= this.maxEventPayloadChars) {
      return value
    }
    return `${value.slice(0, this.maxEventPayloadChars)}…`
  }

  /** Сворачивает слишком большой JSON-объект события в безопасный предпросмотр. */
  private clipJson(value: AgentJsonValue): AgentJsonValue {
    const serialized = JSON.stringify(value)
    if (serialized.length <= this.maxEventPayloadChars) {
      return value
    }
    return {
      truncated: true,
      preview: serialized.slice(0, this.maxEventPayloadChars),
    }
  }

  /** Нормализует техническую ошибку адаптера, сохраняя диагностику отдельно. */
  private normalizeError(
    error: unknown,
    fallbackCode: AgentError['code'],
  ): AgentError {
    if (isAgentRuntimeError(error)) {
      return error
    }
    const message = error instanceof Error ? error.message : String(error)
    return this.agentError(
      fallbackCode,
      'Адаптер агента завершил ход с ошибкой',
      { diagnostic: this.clipText(message) },
    )
  }

  /** Создаёт нормализованную ошибку данных для задачи или журнала. */
  private agentError(
    code: AgentError['code'],
    message: string,
    diagnostic?: AgentJsonValue,
  ): AgentError {
    const details: AgentError = {
      code,
      message,
      diagnostic:
        diagnostic === undefined ? undefined : JSON.stringify(diagnostic),
    }

    return details
  }

  /** Создаёт Error для throw внутри методов runtime с кодом в extensions. */
  private fail(
    code: AgentError['code'],
    message: string,
    diagnostic?: AgentJsonValue,
  ): AgentRuntimeError {
    return Object.assign(
      new Error(message),
      this.agentError(code, message, diagnostic),
    )
  }

  /** Преобразует ошибку в JSON-полезную нагрузку события либо в null. */
  private errorJson(error: AgentError | undefined): AgentJsonValue {
    if (error === undefined) {
      return null
    }
    return {
      code: error.code,
      message: error.message,
      ...(error.diagnostic === undefined
        ? {}
        : { diagnostic: error.diagnostic }),
    }
  }

  /** Фиксирует команду в очереди записи снимка и возвращает ожидаемую запись. */
  private async persist(): Promise<void> {
    await this.queuePersist()
  }

  /** Копирует снимок до следующего изменения и сериализует атомарные записи. */
  private queuePersist(): Promise<void> {
    const snapshot = structuredClone(this.state)
    const write = this.persistenceTail.then(() => this.store.save(snapshot))
    this.persistenceTail = write.catch((error: unknown) => {
      this.logError('Ошибка сохранения состояния задач агентов', error)
    })
    return write
  }

  /** Возвращает время в едином формате ISO для всех сущностей. */
  private timestamp(): string {
    return this.now().toISOString()
  }

  /** Определяет, что задача уже не может перейти в активное состояние. */
  private isTerminalTask(status: AgentTaskStatus): boolean {
    return (
      status === 'succeeded' ||
      status === 'failed' ||
      status === 'cancelled' ||
      status === 'interrupted'
    )
  }

  /** Определяет, что ход уже получил окончательное состояние. */
  private isTerminalTurn(status: AgentTurnStatus): boolean {
    return (
      status === 'succeeded' ||
      status === 'failed' ||
      status === 'cancelled' ||
      status === 'interrupted'
    )
  }
}

type AgentRuntimeError = Error & AgentError

/** Проверяет ошибку, созданную runtime, чтобы не обернуть её повторно. */
function isAgentRuntimeError(error: unknown): error is AgentRuntimeError {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
  )
}

/** Разрешает только явные переходы задачи, исключая противоречивый снимок. */
function isAllowedTaskTransition(
  from: AgentTaskStatus,
  to: AgentTaskStatus,
): boolean {
  if (from === to) {
    return true
  }
  if (from === 'queued') {
    return ['running', 'failed', 'cancelled', 'interrupted'].includes(to)
  }
  if (
    from === 'running' ||
    from === 'waiting_approval' ||
    from === 'waiting_input'
  ) {
    return [
      'queued',
      'running',
      'waiting_approval',
      'waiting_input',
      'succeeded',
      'failed',
      'cancelled',
      'interrupted',
    ].includes(to)
  }
  return false
}

/** Разрешает переходы хода по тем же правилам, что и для задачи. */
function isAllowedTurnTransition(
  from: AgentTurnStatus,
  to: AgentTurnStatus,
): boolean {
  return isAllowedTaskTransition(from, to)
}

/** Определяет статусы, при которых задача всё ещё владеет активным ходом. */
function isActiveTaskStatus(status: AgentTaskStatus): boolean {
  return (
    status === 'running' ||
    status === 'waiting_approval' ||
    status === 'waiting_input'
  )
}

/** Сериализует JSON с отсортированными ключами для стабильного отпечатка команды. */
function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`
  }
  const record = value as Readonly<Record<string, unknown>>
  return `{${Object.keys(record)
    .sort()
    .map(
      (key) => `${JSON.stringify(key)}:${canonicalJson(record[key] ?? null)}`,
    )
    .join(',')}}`
}

/** Хеширует канонический вход, чтобы ключи идемпотентности не копировали его в снимок. */
function fingerprintPayload(value: unknown): string {
  return createHash('sha256').update(canonicalJson(value)).digest('hex')
}
