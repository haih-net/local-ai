import { parentPort, workerData } from 'node:worker_threads'

import type {
  AgentAdapter,
  AgentProviderDefinition,
  AgentTurnHandle,
  PluginCommandHandler,
  PluginJsonValue,
  ServerPlugin,
  ServerPluginActivationContext,
} from '../contracts/server'
import type { WorkerAgentInput, WorkerAgentOutput } from './WorkerAgentAdapter'

interface WorkerData {
  readonly pluginId: string
  readonly entryUrl: string
}

type WorkerMessage =
  | {
      readonly type: 'call'
      readonly callId: number
      readonly command: string
      readonly input: PluginJsonValue
    }
  | WorkerAgentInput
  | { readonly type: 'shutdown' }

interface WorkerExecution {
  readonly adapterId: string
  readonly handle: AgentTurnHandle
}

/** Возвращает читаемое сообщение для передачи ошибки в родительский процесс. */
const formatError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

const port = parentPort
const data = workerData as WorkerData

if (port === null) {
  throw new Error('Серверный плагин должен запускаться в worker-процессе')
}

const commands = new Map<string, PluginCommandHandler>()
const agentAdapters = new Map<string, AgentAdapter>()
const agentProviders = new Map<string, AgentProviderDefinition>()
const agentExecutions = new Map<string, WorkerExecution>()
let plugin: ServerPlugin | undefined

/** Сообщает ядру об ошибке, которая не должна завершать процесс ядра. */
const reportFailure = (error: unknown): void => {
  port.postMessage({ type: 'failed', error: formatError(error) })
}

/** Регистрирует уникальную команду активирующегося плагина. */
const registerCommand = (name: string, handler: PluginCommandHandler): void => {
  if (commands.has(name)) {
    throw new Error(`Команда ${name} уже зарегистрирована`)
  }

  commands.set(name, handler)
}

/** Регистрирует адаптер агента, который worker будет исполнять по команде ядра. */
const registerAgentAdapter = (adapter: AgentAdapter): void => {
  if (agentAdapters.has(adapter.id)) {
    throw new Error(`Адаптер агента ${adapter.id} уже зарегистрирован`)
  }
  agentAdapters.set(adapter.id, adapter)
}

/** Регистрирует описание провайдера, не исполняя его код в основном процессе. */
const registerAgentProvider = (provider: AgentProviderDefinition): void => {
  if (agentProviders.has(provider.id)) {
    throw new Error(`Провайдер ${provider.id} уже зарегистрирован`)
  }
  agentProviders.set(provider.id, provider)
}

const activationContext: ServerPluginActivationContext = {
  registerCommand,
  registerAgentAdapter,
  registerAgentProvider,
}

/** Активирует модуль плагина и публикует список его команд. */
const activatePlugin = async (): Promise<void> => {
  const module = (await import(data.entryUrl)) as { default?: ServerPlugin }

  if (module.default === undefined) {
    throw new Error(
      'Серверный плагин должен экспортировать объект по умолчанию',
    )
  }

  if (module.default.id !== data.pluginId) {
    throw new Error(
      `Экспорт плагина ${module.default.id} не совпадает с манифестом ${data.pluginId}`,
    )
  }

  plugin = module.default
  await plugin.activate(activationContext)
  port.postMessage({
    type: 'ready',
    commands: [...commands.keys()].sort(),
    agentAdapters: [...agentAdapters.values()].map((adapter) => ({
      id: adapter.id,
      capabilities: adapter.capabilities,
    })),
    agentProviders: [...agentProviders.values()],
  })
}

/** Запускает адаптер worker и связывает его handle с долговечным executionId. */
const handleAgentStart = async (
  message: Extract<WorkerMessage, { type: 'agentStart' }>,
): Promise<void> => {
  const adapter = agentAdapters.get(message.adapterId)
  if (adapter === undefined) {
    postAgentOutput({
      type: 'agentStartError',
      adapterId: message.adapterId,
      executionId: message.executionId,
      callId: message.callId,
      error: `Адаптер ${message.adapterId} не зарегистрирован`,
    })
    return
  }

  try {
    const handle = await adapter.execute(message.input, {
      emit: (event) =>
        postAgentOutput({
          type: 'agentEvent',
          adapterId: message.adapterId,
          executionId: message.executionId,
          event,
        }),
    })

    agentExecutions.set(message.executionId, {
      adapterId: message.adapterId,
      handle,
    })
    postAgentOutput({
      type: 'agentStarted',
      adapterId: message.adapterId,
      executionId: message.executionId,
      callId: message.callId,
    })
    void handle.completion
      .then((result) => {
        postAgentOutput({
          type: 'agentCompletion',
          adapterId: message.adapterId,
          executionId: message.executionId,
          result,
        })
      })
      .catch((error: unknown) => {
        postAgentOutput({
          type: 'agentCompletion',
          adapterId: message.adapterId,
          executionId: message.executionId,
          result: {
            status: 'failed',
            error: {
              code: 'adapter_error',
              message: 'Адаптер плагина завершил ход с ошибкой',
              diagnostic: formatError(error),
            },
          },
        })
      })
      .finally(() => {
        agentExecutions.delete(message.executionId)
      })
  } catch (error) {
    postAgentOutput({
      type: 'agentStartError',
      adapterId: message.adapterId,
      executionId: message.executionId,
      callId: message.callId,
      error: formatError(error),
    })
  }
}

/** Выполняет cancel или respond над существующим handle и подтверждает результат. */
const handleAgentControl = async (
  message: Extract<WorkerMessage, { type: 'agentCancel' | 'agentRespond' }>,
): Promise<void> => {
  const execution = agentExecutions.get(message.executionId)
  if (execution === undefined) {
    postAgentOutput({
      type: 'agentControlResult',
      adapterId: message.adapterId,
      callId: message.callId,
      error: 'Выполнение адаптера уже завершено',
    })
    return
  }

  try {
    if (message.type === 'agentCancel') {
      await execution.handle.cancel()
    } else {
      await execution.handle.respond(message.requestId, message.response)
    }
    postAgentOutput({
      type: 'agentControlResult',
      adapterId: message.adapterId,
      callId: message.callId,
    })
  } catch (error) {
    postAgentOutput({
      type: 'agentControlResult',
      adapterId: message.adapterId,
      callId: message.callId,
      error: formatError(error),
    })
  }
}

/** Передаёт типизированный ответ worker в основной процесс. */
const postAgentOutput = (message: WorkerAgentOutput): void => {
  port.postMessage(message)
}

/** Выполняет команду и возвращает результат либо структурированную ошибку. */
const handleCall = async (
  message: Extract<WorkerMessage, { type: 'call' }>,
): Promise<void> => {
  const handler = commands.get(message.command)

  if (handler === undefined) {
    port.postMessage({
      type: 'error',
      callId: message.callId,
      error: `Команда ${message.command} не зарегистрирована`,
    })
    return
  }

  try {
    const result = await handler(message.input)
    port.postMessage({ type: 'result', callId: message.callId, result })
  } catch (error) {
    port.postMessage({
      type: 'error',
      callId: message.callId,
      error: formatError(error),
    })
  }
}

/** Завершает плагин после последнего запланированного вызова. */
const shutdown = async (): Promise<void> => {
  await Promise.allSettled(
    [...agentExecutions.values()].map((execution) => execution.handle.cancel()),
  )
  await plugin?.deactivate?.()
  port.close()
}

port.on('message', (message: WorkerMessage) => {
  if (message.type === 'shutdown') {
    void shutdown()
      .catch(reportFailure)
      .finally(() => process.exit(0))
    return
  }
  if (message.type === 'agentStart') {
    void handleAgentStart(message)
    return
  }
  if (message.type === 'agentCancel' || message.type === 'agentRespond') {
    void handleAgentControl(message)
    return
  }

  void handleCall(message)
})

process.on('uncaughtException', (error) => {
  reportFailure(error)
  process.exit(1)
})

process.on('unhandledRejection', (error) => {
  reportFailure(error)
  process.exit(1)
})

void activatePlugin().catch((error: unknown) => {
  reportFailure(error)
  process.exit(1)
})
