import { describe, expect, it, vi } from 'vitest'

import { AgentActivityBus } from './AgentActivityBus'
import { AgentMessageRuntime } from './AgentMessageRuntime'
import { AgentRegistry } from './AgentRegistry'
import type {
  AgentAdapter,
  AgentExecutionContext,
  AgentProviderDefinition,
  AgentTurnHandle,
  AgentTurnResult,
} from './contracts'

const testProvider: AgentProviderDefinition = {
  id: 'test-agent',
  title: 'Тестовый агент',
  description: 'Адаптер для проверки прямых сообщений',
  adapterId: 'test-adapter',
  capabilities: {
    continuation: true,
    cancellation: true,
    toolCalls: true,
    approvals: false,
    userInput: false,
  },
  configFields: [],
}

/** Создаёт адаптер, который сразу отдаёт ответ с явными границами хода и элемента. */
function createAdapter(): AgentAdapter {
  return {
    id: 'test-adapter',
    capabilities: testProvider.capabilities,
    execute: async (_input, context) => {
      context.emit({
        type: 'turn_started',
        turnId: 'codex-turn',
        status: 'inProgress',
      })
      context.emit({
        type: 'assistant_delta',
        text: 'Привет',
        turnId: 'codex-turn',
        itemId: 'answer',
        itemType: 'agentMessage',
      })
      context.emit({
        type: 'assistant_message',
        text: 'Привет. Чо надо?',
        turnId: 'codex-turn',
        itemId: 'answer',
        itemType: 'agentMessage',
      })
      context.emit({
        type: 'turn_completed',
        turnId: 'codex-turn',
        status: 'completed',
      })
      return {
        completion: Promise.resolve({
          status: 'succeeded',
          result: 'Привет. Чо надо?',
        }),
        cancel: async () => undefined,
        respond: async () => undefined,
      }
    },
  }
}

describe('AgentMessageRuntime', () => {
  it('возвращает ответ без задачи и публикует сгруппированный живой поток', async () => {
    const registry = new AgentRegistry()
    registry.registerProvider(testProvider)
    registry.registerAdapter(createAdapter())
    const activity = new AgentActivityBus()
    const runtime = new AgentMessageRuntime({ registry, activity })
    const observed: Array<{
      readonly type: string
      readonly turnId?: string
      readonly itemId?: string
    }> = []

    const unsubscribe = activity.subscribe((event) => {
      observed.push({
        type: event.type,
        ...(event.turnId === undefined ? {} : { turnId: event.turnId }),
        ...(event.itemId === undefined ? {} : { itemId: event.itemId }),
      })
    })

    const result = await runtime.send({
      providerId: 'test-agent',
      message: 'Привет',
    })

    expect(result).toMatchObject({
      status: 'succeeded',
      content: 'Привет. Чо надо?',
    })
    expect(observed).toEqual([
      { type: 'message.accepted', turnId: result.invocationId },
      { type: 'turn.started', turnId: 'codex-turn' },
      { type: 'item.delta', turnId: 'codex-turn', itemId: 'answer' },
      { type: 'item.completed', turnId: 'codex-turn', itemId: 'answer' },
      { type: 'turn.completed', turnId: 'codex-turn' },
      { type: 'message.completed', turnId: result.invocationId },
    ])
    unsubscribe()
  })
})

it('публикует token.usage в шину с source message и отдаёт его в журнал вызова', async () => {
  const registry = new AgentRegistry()
  registry.registerProvider(testProvider)
  const controlled = createControlledAdapter()
  registry.registerAdapter(controlled.adapter)
  const activity = new AgentActivityBus()
  const runtime = new AgentMessageRuntime({ registry, activity })
  const observed: Array<{
    readonly type: string
    readonly source: string
    readonly invocationId?: string
    readonly providerId?: string
    readonly turnId?: string
    readonly payload: unknown
  }> = []

  const unsubscribe = activity.subscribe((event) => {
    observed.push({
      type: event.type,
      source: event.source,
      ...(event.invocationId === undefined
        ? {}
        : { invocationId: event.invocationId }),
      ...(event.providerId === undefined
        ? {}
        : { providerId: event.providerId }),
      ...(event.turnId === undefined ? {} : { turnId: event.turnId }),
      payload: event.payload,
    })
  })

  const invocation = runtime.start({
    providerId: 'test-agent',
    message: 'Посчитай токены',
  })

  await flushRuntime()

  const turn = controlled.turns[0]
  expect(turn).toBeDefined()
  turn?.context.emit({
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
  turn?.context.emit({
    type: 'turn_completed',
    turnId: 'codex-turn',
    status: 'completed',
  })
  turn?.resolve({ status: 'succeeded', result: 'Готово' })
  await flushRuntime()

  expect(observed).toContainEqual({
    type: 'token.usage',
    source: 'message',
    invocationId: invocation.id,
    providerId: 'test-agent',
    turnId: 'codex-turn',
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
  })

  const journal: Array<{
    readonly type: string
    readonly turnId?: string
  }> = []

  for await (const event of runtime.subscribe(invocation.id)) {
    journal.push({
      type: event.type,
      ...(event.turnId === undefined ? {} : { turnId: event.turnId }),
    })
  }
  expect(journal).toContainEqual({ type: 'token.usage', turnId: 'codex-turn' })
  expect(journal).toContainEqual({
    type: 'turn.completed',
    turnId: 'codex-turn',
  })
  unsubscribe()
})

interface ControlledTurn {
  readonly context: AgentExecutionContext
  readonly cancel: ReturnType<typeof vi.fn>
  readonly resolve: (result: AgentTurnResult) => void
}

/** Создаёт адаптер, ход которого завершается только из теста. */
function createControlledAdapter(): {
  readonly adapter: AgentAdapter
  readonly turns: ControlledTurn[]
} {
  const turns: ControlledTurn[] = []
  const adapter: AgentAdapter = {
    id: 'test-adapter',
    capabilities: testProvider.capabilities,
    execute: async (_input, context) => {
      let resolveCompletion: (result: AgentTurnResult) => void = () => undefined
      const completion = new Promise<AgentTurnResult>((resolve) => {
        resolveCompletion = resolve
      })

      const cancel = vi.fn(async () => {
        context.emit({
          type: 'turn_completed',
          turnId: 'codex-turn',
          status: 'cancelled',
        })
        resolveCompletion({ status: 'cancelled' })
      })

      turns.push({ context, cancel, resolve: resolveCompletion })
      const handle: AgentTurnHandle = {
        completion,
        cancel,
        respond: async () => undefined,
      }

      return handle
    },
  }

  return { adapter, turns }
}

/** Даёт завершиться микрозадачам адаптера и runtime. */
const flushRuntime = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('AgentMessageRuntime: жизнь вызова независимо от соединения', () => {
  it('продолжает вызов после отключения подписчика и отдаёт пропущенный хвост', async () => {
    const registry = new AgentRegistry()
    registry.registerProvider(testProvider)
    const controlled = createControlledAdapter()
    registry.registerAdapter(controlled.adapter)
    const activity = new AgentActivityBus()
    const runtime = new AgentMessageRuntime({ registry, activity })
    const command = {
      providerId: 'test-agent',
      message: 'Долгая задача',
      clientRequestId: 'inv-connected',
    }

    const invocation = runtime.start(command)
    const firstStream = runtime.subscribe(invocation.id)
    const firstEvent = await firstStream.next()

    expect(firstEvent.value?.type).toBe('message.accepted')

    await firstStream.return(undefined)
    const turn = controlled.turns[0]
    expect(turn).toBeDefined()
    turn?.context.emit({
      type: 'assistant_delta',
      text: 'Часть ',
      turnId: 'codex-turn',
      itemId: 'answer',
    })
    turn?.context.emit({
      type: 'assistant_message',
      text: 'Часть ответа',
      turnId: 'codex-turn',
      itemId: 'answer',
    })
    turn?.context.emit({
      type: 'turn_completed',
      turnId: 'codex-turn',
      status: 'completed',
    })
    turn?.resolve({ status: 'succeeded', result: 'Часть ответа' })
    await flushRuntime()

    const replayed: string[] = []
    for await (const event of runtime.subscribe(invocation.id, {
      afterSequence: 1,
    })) {
      replayed.push(event.type)
    }

    expect(turn?.cancel).not.toHaveBeenCalled()
    expect(replayed).toEqual([
      'item.delta',
      'item.completed',
      'turn.completed',
      'message.completed',
    ])
    expect(runtime.getInvocation(invocation.id)).toMatchObject({
      status: 'succeeded',
      result: 'Часть ответа',
    })
  })

  it('отменяет вызов только по явной команде и подтверждает статус', async () => {
    const registry = new AgentRegistry()
    registry.registerProvider(testProvider)
    const controlled = createControlledAdapter()
    registry.registerAdapter(controlled.adapter)
    const runtime = new AgentMessageRuntime({
      registry,
      activity: new AgentActivityBus(),
    })

    const invocation = runtime.start({
      providerId: 'test-agent',
      message: 'Отмени меня',
      clientRequestId: 'inv-cancel',
    })

    await flushRuntime()
    const cancelled = await runtime.cancel(invocation.id)

    expect(controlled.turns[0]?.cancel).toHaveBeenCalledTimes(1)
    expect(cancelled.status).toBe('cancelled')

    const events: string[] = []
    for await (const event of runtime.subscribe(invocation.id)) {
      events.push(
        event.type === 'message.failed'
          ? `${event.type}:${String((event.payload as { code?: string }).code)}`
          : event.type,
      )
    }
    expect(events).toContain('message.failed:cancelled')
  })

  it('повторяет clientRequestId идемпотентно, но не путает другое сообщение', async () => {
    const registry = new AgentRegistry()
    registry.registerProvider(testProvider)
    const controlled = createControlledAdapter()
    registry.registerAdapter(controlled.adapter)
    const runtime = new AgentMessageRuntime({
      registry,
      activity: new AgentActivityBus(),
    })

    const command = {
      providerId: 'test-agent',
      message: 'Один раз',
      clientRequestId: 'inv-idempotent',
    }

    const first = runtime.start(command)
    const second = runtime.start(command)
    const conflict = runtime.start({
      ...command,
      message: 'Другое сообщение',
    })

    const sessionConflict = runtime.start({
      ...command,
      sessionId: 'другая-сессия',
    })

    expect(second.id).toBe(first.id)
    expect(controlled.turns).toHaveLength(1)
    expect(conflict.status).toBe('failed')
    expect(conflict.error?.code).toBe('idempotency_conflict')
    expect(sessionConflict.error?.code).toBe('idempotency_conflict')

    controlled.turns[0]?.resolve({ status: 'succeeded', result: 'Готово' })
    await flushRuntime()
  })
})

describe('AgentMessageRuntime: диалог адресуется sessionId', () => {
  it('выдаёт sessionId нового треда и продолжает его по переданному sessionId', async () => {
    const registry = new AgentRegistry()
    registry.registerProvider(testProvider)
    const inputs: Array<{ readonly sessionId?: string }> = []
    registry.registerAdapter({
      id: 'test-adapter',
      capabilities: testProvider.capabilities,
      execute: async (input, context) => {
        inputs.push({
          ...(input.sessionId === undefined
            ? {}
            : { sessionId: input.sessionId }),
        })
        context.emit({ type: 'session_changed', sessionId: 'codex-thread' })
        context.emit({
          type: 'assistant_message',
          text: 'Ответ',
          turnId: 'codex-turn',
          itemId: 'answer',
          itemType: 'agentMessage',
        })
        return {
          completion: Promise.resolve({ status: 'succeeded', result: 'Ответ' }),
          cancel: async () => undefined,
          respond: async () => undefined,
        }
      },
    })
    const activity = new AgentActivityBus()
    const runtime = new AgentMessageRuntime({ registry, activity })
    const sessionEvents: Array<string | undefined> = []
    const unsubscribe = activity.subscribe((event) => {
      if (event.type === 'session.changed') {
        sessionEvents.push(event.sessionId)
      }
    })

    const fresh = await runtime.send({
      providerId: 'test-agent',
      message: 'Первый',
    })

    expect(fresh).toMatchObject({
      status: 'succeeded',
      sessionId: 'codex-thread',
    })

    const continued = await runtime.send({
      providerId: 'test-agent',
      message: 'Второй',
      sessionId: 'codex-thread',
    })

    expect(continued).toMatchObject({
      status: 'succeeded',
      sessionId: 'codex-thread',
    })
    expect(inputs).toEqual([{}, { sessionId: 'codex-thread' }])
    expect(sessionEvents).toEqual(['codex-thread', 'codex-thread'])
    expect(
      runtime
        .listInvocations({ sessionId: 'codex-thread' })
        .map((invocation) => invocation.sessionId),
    ).toEqual(['codex-thread', 'codex-thread'])
    expect(runtime.listInvocations({ sessionId: 'чужой-тред' })).toEqual([])
    unsubscribe()
  })
})
