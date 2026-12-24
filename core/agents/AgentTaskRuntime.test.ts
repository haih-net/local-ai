import type {
  AgentAdapter,
  AgentAdapterEvent,
  AgentExecutionContext,
  AgentTurnHandle,
  AgentTurnInput,
  AgentTurnResult,
} from './contracts'
import { AgentActivityBus } from './AgentActivityBus'
import type { AgentActivityEvent } from './messageContracts'
import { AgentRegistry } from './AgentRegistry'
import { AgentTaskRuntime } from './AgentTaskRuntime'
import { MemoryAgentTaskStore } from './TaskStore'

interface ControlledExecution {
  readonly input: AgentTurnInput
  readonly emit: (event: AgentAdapterEvent) => void
  readonly resolve: (result: AgentTurnResult) => void
  readonly cancelled: Promise<void>
}

/** Подменный адаптер завершает ходы только по команде теста. */
class ControlledAdapter implements AgentAdapter {
  readonly id = 'controlled'
  readonly capabilities = {
    continuation: true,
    cancellation: true,
    toolCalls: true,
    approvals: true,
    userInput: true,
  }
  readonly executions: ControlledExecution[] = []
  readonly responses: Array<{
    readonly requestId: string
    readonly approved?: boolean
  }> = []

  /** Сохраняет управляемый ход и возвращает handle с отдельной отменой. */
  async execute(
    input: AgentTurnInput,
    context: AgentExecutionContext,
  ): Promise<AgentTurnHandle> {
    let resolveCompletion: (result: AgentTurnResult) => void = () => undefined
    let resolveCancelled: () => void = () => undefined
    const completion = new Promise<AgentTurnResult>((resolve) => {
      resolveCompletion = resolve
    })

    const cancelled = new Promise<void>((resolve) => {
      resolveCancelled = resolve
    })

    this.executions.push({
      input,
      emit: context.emit,
      resolve: resolveCompletion,
      cancelled,
    })
    return {
      completion,
      cancel: async () => {
        resolveCompletion({ status: 'cancelled' })
        resolveCancelled()
      },
      respond: async (requestId, response) => {
        this.responses.push({
          requestId,
          ...(response.approved === undefined
            ? {}
            : { approved: response.approved }),
        })
      },
    }
  }
}

/** Создаёт runtime с одним тестовым адаптером и провайдером. */
async function createRuntime(
  adapter: ControlledAdapter,
  store = new MemoryAgentTaskStore(),
  options: {
    readonly maxActiveTurns?: number
    readonly turnTimeoutMs?: number
    readonly activity?: AgentActivityBus
  } = {},
): Promise<{
  readonly runtime: AgentTaskRuntime
  readonly registry: AgentRegistry
}> {
  const registry = new AgentRegistry()
  registry.registerAdapter(adapter)
  registry.registerProvider({
    id: 'controlled-provider',
    title: 'Controlled',
    description: 'Тестовый провайдер',
    adapterId: adapter.id,
    capabilities: adapter.capabilities,
    configFields: [],
  })
  const runtime = new AgentTaskRuntime({
    registry,
    store,
    ...(options.activity === undefined ? {} : { activity: options.activity }),
    ...(options.maxActiveTurns === undefined
      ? {}
      : { maxActiveTurns: options.maxActiveTurns }),
    turnTimeoutMs: options.turnTimeoutMs ?? 5_000,
  })

  await runtime.start()
  return { runtime, registry }
}

/** Ждёт появления наблюдаемого условия без фиксированной задержки. */
async function waitFor(predicate: () => boolean): Promise<void> {
  const deadline = Date.now() + 1_000
  while (!predicate()) {
    if (Date.now() > deadline) {
      throw new Error('Условие теста не наступило')
    }
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
}

const actor = { kind: 'user', id: 'test' } as const

describe('AgentTaskRuntime', () => {
  it('создаёт задачу один раз по clientRequestId и сохраняет монотонный журнал', async () => {
    const adapter = new ControlledAdapter()
    const { runtime } = await createRuntime(adapter)

    const first = await runtime.createTask({
      clientRequestId: 'create-1',
      providerId: 'controlled-provider',
      prompt: 'Проверь систему',
      actor,
    })

    await waitFor(() => adapter.executions.length === 1)
    const duplicate = await runtime.createTask({
      clientRequestId: 'create-1',
      providerId: 'controlled-provider',
      prompt: 'Проверь систему',
      actor,
    })

    expect(duplicate.id).toBe(first.id)
    expect(adapter.executions).toHaveLength(1)
    adapter.executions[0]?.emit({
      type: 'session_changed',
      sessionId: 'session-1',
    })
    adapter.executions[0]?.resolve({ status: 'succeeded', result: 'Готово' })
    await waitFor(() => runtime.getTask(first.id)?.status === 'succeeded')

    const events = runtime.listEvents(first.id)
    expect(events.map((event) => event.sequence)).toEqual(
      [...events].map((event) => event.sequence).sort((a, b) => a - b),
    )
    expect(new Set(events.map((event) => event.sequence)).size).toBe(
      events.length,
    )
    expect(events.at(-1)?.sequence).toBeGreaterThan(1)
  })

  it('не запускает два хода одной задачи одновременно и передаёт sessionId продолжению', async () => {
    const adapter = new ControlledAdapter()
    const { runtime } = await createRuntime(adapter)
    const task = await runtime.createTask({
      clientRequestId: 'create',
      providerId: 'controlled-provider',
      prompt: 'Первый ход',
      actor,
    })

    await waitFor(() => adapter.executions.length === 1)
    adapter.executions[0]?.emit({
      type: 'session_changed',
      sessionId: 'thread-1',
    })
    await runtime.continueTask({
      clientRequestId: 'continue',
      taskId: task.id,
      prompt: 'Второй ход',
      actor,
    })

    expect(adapter.executions).toHaveLength(1)
    adapter.executions[0]?.resolve({
      status: 'succeeded',
      result: 'Первый ответ',
    })
    await waitFor(() => adapter.executions.length === 2)
    expect(adapter.executions[1]?.input.sessionId).toBe('thread-1')
    adapter.executions[1]?.resolve({
      status: 'succeeded',
      result: 'Второй ответ',
    })
    await waitFor(() => runtime.getTask(task.id)?.status === 'succeeded')
  })

  it('отменяет ожидающий ход и активный ход только после подтверждения адаптера', async () => {
    const adapter = new ControlledAdapter()
    const { runtime } = await createRuntime(
      adapter,
      new MemoryAgentTaskStore(),
      {
        maxActiveTurns: 1,
      },
    )

    const first = await runtime.createTask({
      clientRequestId: 'first',
      providerId: 'controlled-provider',
      prompt: 'Первый',
      actor,
    })

    const second = await runtime.createTask({
      clientRequestId: 'second',
      providerId: 'controlled-provider',
      prompt: 'Второй',
      actor,
    })

    await waitFor(() => adapter.executions.length === 1)

    const queuedCancelled = await runtime.cancelTask({
      clientRequestId: 'cancel-queued',
      taskId: second.id,
      actor,
    })

    expect(queuedCancelled.status).toBe('cancelled')

    const activeCancelled = await runtime.cancelTask({
      clientRequestId: 'cancel-active',
      taskId: first.id,
      actor,
    })

    expect(activeCancelled.status).toBe('cancelled')
    expect(adapter.executions).toHaveLength(1)
  })

  it('прерывает незавершённую задачу после рестарта и отдаёт хвост подписки', async () => {
    const store = new MemoryAgentTaskStore()
    await store.save({
      version: 1,
      lastSequence: 7,
      commands: [],
      pendingRequests: [],
      events: [],
      tasks: [
        {
          id: 'stored-task',
          providerId: 'controlled-provider',
          adapterId: 'controlled',
          title: 'Старая задача',
          initiator: actor,
          visibility: 'local',
          status: 'running',
          config: {},
          turns: [
            {
              id: 'stored-turn',
              input: 'Работа',
              status: 'running',
              attempt: 1,
              createdAt: '2026-01-01T00:00:00.000Z',
            },
          ],
          messages: [],
          activeTurnId: 'stored-turn',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    })
    const adapter = new ControlledAdapter()
    const { runtime } = await createRuntime(adapter, store)
    const recovered = runtime.getTask('stored-task')

    expect(recovered?.status).toBe('interrupted')
    expect(recovered?.turns[0]?.status).toBe('interrupted')
    const iterator = runtime
      .subscribe({
        taskId: 'stored-task',
        afterSequence: 0,
      })
      [Symbol.asyncIterator]()

    const event = await iterator.next()
    expect(event.value?.sequence).toBe(8)
    await iterator.return?.(undefined)
  })

  it('сохраняет timeout, даже если адаптер отвечает на отмену статусом cancelled', async () => {
    const adapter = new ControlledAdapter()
    const { runtime } = await createRuntime(
      adapter,
      new MemoryAgentTaskStore(),
      { turnTimeoutMs: 20 },
    )

    const task = await runtime.createTask({
      clientRequestId: 'timeout-create',
      providerId: 'controlled-provider',
      prompt: 'Зависни',
      actor,
    })

    await waitFor(() => runtime.getTask(task.id)?.status === 'failed')
    expect(runtime.getTask(task.id)).toMatchObject({
      error: { code: 'timeout' },
    })
  })

  it('помечает активный ход interrupted при остановке runtime', async () => {
    const adapter = new ControlledAdapter()
    const { runtime } = await createRuntime(adapter)
    const task = await runtime.createTask({
      clientRequestId: 'close-create',
      providerId: 'controlled-provider',
      prompt: 'Работай',
      actor,
    })

    await waitFor(() => adapter.executions.length === 1)

    await runtime.close()
    expect(runtime.getTask(task.id)?.status).toBe('interrupted')
  })

  it('ждёт ответа через API runtime и возвращает ход к выполнению после решения', async () => {
    const adapter = new ControlledAdapter()
    const { runtime } = await createRuntime(adapter)
    const task = await runtime.createTask({
      clientRequestId: 'approval-create',
      providerId: 'controlled-provider',
      prompt: 'Нужно подтверждение',
      actor,
    })

    await waitFor(() => adapter.executions.length === 1)
    adapter.executions[0]?.emit({
      type: 'approval_requested',
      requestId: 'approval-1',
      title: 'Запустить команду',
      details: { command: 'true' },
    })
    await waitFor(() => runtime.getTask(task.id)?.status === 'waiting_approval')

    const resumed = await runtime.respondToRequest({
      clientRequestId: 'approval-response',
      taskId: task.id,
      requestId: 'approval-1',
      response: { approved: true },
      actor,
    })

    expect(resumed.status).toBe('running')
    expect(adapter.responses).toEqual([
      { requestId: 'approval-1', approved: true },
    ])
  })

  it('не сохраняет секретное поле провайдера в конфигурации задачи', async () => {
    const adapter = new ControlledAdapter()
    const { runtime, registry } = await createRuntime(adapter)
    registry.registerProvider({
      id: 'secret-provider',
      title: 'Secret',
      description: 'Проверка секретов',
      adapterId: adapter.id,
      capabilities: adapter.capabilities,
      configFields: [
        {
          name: 'apiKey',
          label: 'API-ключ',
          type: 'password',
          required: true,
          secret: true,
        },
      ],
    })

    await expect(
      runtime.createTask({
        clientRequestId: 'secret-create',
        providerId: 'secret-provider',
        prompt: 'Проверь ключ',
        config: { apiKey: 'secret-value' },
        actor,
      }),
    ).rejects.toMatchObject({ code: 'validation' })
    expect(runtime.listTasks()).toEqual([])
  })
})

describe('AgentTaskRuntime: расход токенов', () => {
  it('публикует token.usage в шину активности, не записывая его в журнал и state.json', async () => {
    const adapter = new ControlledAdapter()
    const store = new MemoryAgentTaskStore()
    const activity = new AgentActivityBus()
    const observed: AgentActivityEvent[] = []
    const unsubscribe = activity.subscribe((event) => observed.push(event))
    const { runtime } = await createRuntime(adapter, store, { activity })

    const task = await runtime.createTask({
      clientRequestId: 'token-task',
      providerId: 'controlled-provider',
      prompt: 'Посчитай токены',
      actor: { kind: 'user', id: 'user-1' },
    })

    await waitFor(() => adapter.executions.length > 0)

    const execution = adapter.executions[0]
    execution?.emit({
      type: 'token_usage',
      turnId: 'codex-turn',
      turn: {
        inputTokens: 27600,
        cachedInputTokens: 26500,
        cacheWriteInputTokens: 0,
        outputTokens: 296,
        reasoningOutputTokens: 160,
        totalTokens: 27896,
      },
      step: {
        inputTokens: 27600,
        cachedInputTokens: 26500,
        cacheWriteInputTokens: 0,
        outputTokens: 296,
        reasoningOutputTokens: 160,
        totalTokens: 27896,
      },
      context: { tokens: 27600, window: 122000, estimated: false },
    })
    execution?.resolve({ status: 'succeeded', result: 'Готово' })
    await waitFor(() => runtime.getTask(task.id)?.status === 'succeeded')
    await runtime.close()
    unsubscribe()

    const turnId = task.turns[0]?.id
    expect(turnId).toBeDefined()
    const tokenEvents = observed.filter((event) => event.type === 'token.usage')
    expect(tokenEvents).toHaveLength(1)
    expect(tokenEvents[0]).toEqual(
      expect.objectContaining({
        source: 'task',
        type: 'token.usage',
        providerId: 'controlled-provider',
        taskId: task.id,
        turnId,
        payload: {
          turn: {
            inputTokens: 27600,
            cachedInputTokens: 26500,
            cacheWriteInputTokens: 0,
            outputTokens: 296,
            reasoningOutputTokens: 160,
            totalTokens: 27896,
          },
          step: {
            inputTokens: 27600,
            cachedInputTokens: 26500,
            cacheWriteInputTokens: 0,
            outputTokens: 296,
            reasoningOutputTokens: 160,
            totalTokens: 27896,
          },
          context: { tokens: 27600, window: 122000, estimated: false },
        },
      }),
    )

    const journal = runtime.listEvents(task.id)
    expect(JSON.stringify(journal)).not.toContain('token.usage')
    expect(JSON.stringify(journal)).not.toContain('27896')

    const saved = await store.load()
    expect(JSON.stringify(saved)).not.toContain('token.usage')
    expect(JSON.stringify(saved)).not.toContain('27896')
  })
})
