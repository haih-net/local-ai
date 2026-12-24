import { Worker } from 'node:worker_threads'

import type { AgentRegistry } from '../agents/AgentRegistry'
import type { AgentProviderDefinition } from '../agents/contracts'
import type {
  PluginJsonValue,
  ServerPluginDescriptor,
  ServerPluginDiscoveryIssue,
  ServerPluginState,
  ServerPluginStatus,
} from '../contracts/server'
import {
  WorkerAgentAdapter,
  type WorkerAgentAdapterDescriptor,
  type WorkerAgentOutput,
} from './WorkerAgentAdapter'

type WorkerOutput =
  | {
      readonly type: 'ready'
      readonly commands: readonly string[]
      readonly agentAdapters: readonly WorkerAgentAdapterDescriptor[]
      readonly agentProviders: readonly AgentProviderDefinition[]
    }
  | { readonly type: 'failed'; readonly error: string }
  | {
      readonly type: 'result'
      readonly callId: number
      readonly result: PluginJsonValue
    }
  | { readonly type: 'error'; readonly callId: number; readonly error: string }
  | WorkerAgentOutput

interface PendingCall {
  readonly resolve: (value: PluginJsonValue) => void
  readonly reject: (error: Error) => void
  readonly timeout: NodeJS.Timeout
}

interface PluginRecord {
  descriptor: ServerPluginDescriptor
  status: ServerPluginStatus
  commands: readonly string[]
  error?: string
  updatedAt: string
  worker?: Worker
  generation: number
  intentionalStop: boolean
  readonly pendingCalls: Map<number, PendingCall>
  readonly readyWaiters: Array<(state: ServerPluginState) => void>
  readonly agentAdapters: Map<string, WorkerAgentAdapter>
  readonly registrationDisposers: Array<() => void>
}

interface SupervisorOptions {
  readonly startupTimeoutMs?: number
  readonly callTimeoutMs?: number
  readonly shutdownTimeoutMs?: number
  readonly agentRegistry?: AgentRegistry
}

/** Управляет изолированными серверными плагинами и публикует изменения их состояния. */
export class PluginSupervisor {
  private readonly records = new Map<string, PluginRecord>()
  private readonly listeners = new Set<(state: ServerPluginState) => void>()
  private readonly startupTimeoutMs: number
  private readonly callTimeoutMs: number
  private readonly shutdownTimeoutMs: number
  private readonly agentRegistry?: AgentRegistry
  private discoveryIssues: readonly ServerPluginDiscoveryIssue[]
  private nextCallId = 1

  /** Подготавливает остановленные записи, не запуская код плагинов в процессе ядра. */
  constructor(
    descriptors: readonly ServerPluginDescriptor[],
    discoveryIssues: readonly ServerPluginDiscoveryIssue[] = [],
    options: SupervisorOptions = {},
  ) {
    this.discoveryIssues = discoveryIssues
    this.startupTimeoutMs = options.startupTimeoutMs ?? 10_000
    this.callTimeoutMs = options.callTimeoutMs ?? 30_000
    this.shutdownTimeoutMs = options.shutdownTimeoutMs ?? 5_000
    this.agentRegistry = options.agentRegistry

    for (const descriptor of descriptors) {
      this.records.set(descriptor.manifest.id, this.createRecord(descriptor))
    }
  }

  /** Синхронизирует запущенные плагины с новым каталогом после установки или удаления. */
  async replaceCatalog(
    descriptors: readonly ServerPluginDescriptor[],
    discoveryIssues: readonly ServerPluginDiscoveryIssue[],
  ): Promise<void> {
    this.discoveryIssues = discoveryIssues
    const nextById = new Map(
      descriptors.map((descriptor) => [descriptor.manifest.id, descriptor]),
    )

    for (const [pluginId] of this.records) {
      if (!nextById.has(pluginId)) {
        await this.stop(pluginId)
        this.records.delete(pluginId)
      }
    }

    for (const descriptor of descriptors) {
      const existing = this.records.get(descriptor.manifest.id)

      if (existing === undefined) {
        this.records.set(descriptor.manifest.id, this.createRecord(descriptor))
        void this.start(descriptor.manifest.id)
        continue
      }

      const changed =
        JSON.stringify(existing.descriptor.manifest) !==
          JSON.stringify(descriptor.manifest) ||
        existing.descriptor.entryUrl !== descriptor.entryUrl

      existing.descriptor = descriptor

      if (changed) {
        void this.restart(descriptor.manifest.id).catch((error: unknown) => {
          console.error(
            `Не удалось перезапустить плагин ${descriptor.manifest.id}`,
            error,
          )
        })
      }
    }
  }

  /** Возвращает копии наблюдаемых состояний всех установленных серверных плагинов. */
  list(): readonly ServerPluginState[] {
    return [...this.records.values()]
      .map((record) => this.toState(record))
      .sort((left, right) => left.id.localeCompare(right.id))
  }

  /** Возвращает ошибки манифестов, обнаруженные при последнем чтении каталога. */
  getIssues(): readonly ServerPluginDiscoveryIssue[] {
    return this.discoveryIssues
  }

  /** Подписывает GraphQL-поток на изменения состояний без раскрытия внутреннего хранилища. */
  subscribe(listener: (state: ServerPluginState) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Запускает все серверные плагины независимо друг от друга. */
  async startAll(): Promise<void> {
    await Promise.all(
      [...this.records.keys()].map((pluginId) => this.start(pluginId)),
    )
  }

  /** Запускает плагин в новом worker и ждёт активации либо ошибки. */
  start(pluginId: string): Promise<ServerPluginState> {
    const record = this.requireRecord(pluginId)

    if (record.status === 'ready' || record.status === 'starting') {
      return Promise.resolve(this.toState(record))
    }

    const generation = record.generation + 1
    record.generation = generation
    record.intentionalStop = false
    record.commands = []
    this.clearAgentRegistrations(record, 'Плагин перезапускается')
    delete record.error
    this.setStatus(record, 'starting')

    const workerUrl = new URL('./plugin-worker.ts', import.meta.url)
    const worker = new Worker(workerUrl, {
      workerData: {
        pluginId,
        entryUrl: record.descriptor.entryUrl,
      },
      execArgv: ['--import', 'tsx'],
    })

    record.worker = worker

    const activation = new Promise<ServerPluginState>((resolve) => {
      record.readyWaiters.push(resolve)
    })

    const startupTimer = setTimeout(() => {
      if (record.generation === generation && record.status === 'starting') {
        record.error = 'Плагин не активировался за отведённое время'
        void worker.terminate()
      }
    }, this.startupTimeoutMs)

    startupTimer.unref()
    void activation.finally(() => clearTimeout(startupTimer))

    worker.on('message', (message: WorkerOutput) => {
      if (record.generation !== generation) {
        return
      }

      this.handleWorkerMessage(record, message)
    })
    worker.on('error', (error) => {
      if (record.generation === generation) {
        this.failRecord(record, error.message)
      }
    })
    worker.on('exit', (code) => {
      if (record.generation !== generation) {
        return
      }

      if (record.status === 'ready' && !record.intentionalStop) {
        this.failRecord(record, `Worker плагина завершился с кодом ${code}`)
      } else if (record.status === 'starting' && !record.intentionalStop) {
        this.failRecord(
          record,
          record.error ?? `Worker плагина завершился с кодом ${code}`,
        )
      }
    })

    return activation
  }

  /** Останавливает worker и завершает ожидающие команды управляемой ошибкой. */
  async stop(pluginId: string): Promise<ServerPluginState> {
    const record = this.requireRecord(pluginId)
    const worker = record.worker
    record.intentionalStop = true
    record.generation += 1
    this.rejectPendingCalls(record, 'Плагин остановлен')
    this.clearAgentRegistrations(record, 'Плагин остановлен')

    if (worker !== undefined && worker.threadId !== -1) {
      worker.postMessage({ type: 'shutdown' })
      await Promise.race([
        new Promise<void>((resolve) => worker.once('exit', () => resolve())),
        new Promise<void>((resolve) => {
          const timeout = setTimeout(resolve, this.shutdownTimeoutMs)
          timeout.unref()
        }),
      ])

      if (worker.threadId !== -1) {
        await worker.terminate()
      }
    }

    delete record.worker
    record.commands = []
    delete record.error
    this.setStatus(record, 'stopped')
    this.resolveWaiters(record)

    return this.toState(record)
  }

  /** Перезапускает только выбранный плагин, не затрагивая остальные и процесс ядра. */
  async restart(pluginId: string): Promise<ServerPluginState> {
    await this.stop(pluginId)
    return this.start(pluginId)
  }

  /** Вызывает команду плагина через изолированную границу с ограничением ожидания. */
  call(
    pluginId: string,
    command: string,
    input: PluginJsonValue,
  ): Promise<PluginJsonValue> {
    const record = this.requireRecord(pluginId)

    if (record.status !== 'ready' || record.worker === undefined) {
      return Promise.reject(new Error(`Плагин ${pluginId} не запущен`))
    }

    if (!record.commands.includes(command)) {
      return Promise.reject(new Error(`Команда ${command} не зарегистрирована`))
    }

    const callId = this.nextCallId
    this.nextCallId += 1
    const worker = record.worker

    return new Promise<PluginJsonValue>((resolve, reject) => {
      const timeout = setTimeout(() => {
        record.pendingCalls.delete(callId)
        const message = `Команда ${command} не завершилась вовремя`
        reject(new Error(message))
        this.failRecord(record, message)
      }, this.callTimeoutMs)

      timeout.unref()
      record.pendingCalls.set(callId, { resolve, reject, timeout })
      worker.postMessage({ type: 'call', callId, command, input })
    })
  }

  /** Останавливает все worker-процессы при штатном завершении сервера. */
  async close(): Promise<void> {
    await Promise.all([...this.records.keys()].map((id) => this.stop(id)))
    this.listeners.clear()
  }

  /** Находит запись плагина и сообщает, если его нет в установленном каталоге. */
  private requireRecord(pluginId: string): PluginRecord {
    const record = this.records.get(pluginId)

    if (record === undefined) {
      throw new Error(`Серверный плагин ${pluginId} не установлен`)
    }

    return record
  }

  /** Создаёт остановленную запись каталога без выполнения пользовательского кода. */
  private createRecord(descriptor: ServerPluginDescriptor): PluginRecord {
    return {
      descriptor,
      status: 'stopped',
      commands: [],
      updatedAt: new Date().toISOString(),
      generation: 0,
      intentionalStop: false,
      pendingCalls: new Map(),
      readyWaiters: [],
      agentAdapters: new Map(),
      registrationDisposers: [],
    }
  }

  /** Преобразует внутреннее состояние в публичный неизменяемый снимок. */
  private toState(record: PluginRecord): ServerPluginState {
    const { manifest } = record.descriptor

    return {
      id: manifest.id,
      name: manifest.name,
      version: manifest.version,
      status: record.status,
      commands: [...record.commands],
      ...(record.error === undefined ? {} : { error: record.error }),
      updatedAt: record.updatedAt,
    }
  }

  /** Обновляет состояние и уведомляет подписчиков одним снимком. */
  private setStatus(record: PluginRecord, status: ServerPluginStatus): void {
    record.status = status
    record.updatedAt = new Date().toISOString()
    const state = this.toState(record)

    for (const listener of this.listeners) {
      listener(state)
    }
  }

  /** Обрабатывает сообщения worker, не доверяя его данным как внутреннему состоянию. */
  private handleWorkerMessage(
    record: PluginRecord,
    message: WorkerOutput,
  ): void {
    if (message.type === 'ready') {
      record.commands = message.commands
      this.installAgentRegistrations(
        record,
        message.agentAdapters,
        message.agentProviders,
      )
      delete record.error
      this.setStatus(record, 'ready')
      this.resolveWaiters(record)
      return
    }

    if (message.type === 'failed') {
      this.failRecord(record, message.error)
      return
    }

    if (isWorkerAgentOutput(message)) {
      const adapter = record.agentAdapters.get(message.adapterId)
      adapter?.handleMessage(message)
      return
    }

    const pending = record.pendingCalls.get(message.callId)

    if (pending === undefined) {
      return
    }

    clearTimeout(pending.timeout)
    record.pendingCalls.delete(message.callId)

    if (message.type === 'result') {
      pending.resolve(message.result)
    } else {
      pending.reject(new Error(message.error))
    }
  }

  /** Переводит плагин в ошибку и прекращает его изолированный worker. */
  private failRecord(record: PluginRecord, error: string): void {
    record.error = error
    this.rejectPendingCalls(record, error)
    this.clearAgentRegistrations(record, error)
    this.setStatus(record, 'failed')
    this.resolveWaiters(record)

    const worker = record.worker

    if (worker !== undefined && worker.threadId !== -1) {
      void worker.terminate()
    }
  }

  /** Отклоняет все команды, которые больше не могут получить ответ. */
  private rejectPendingCalls(record: PluginRecord, message: string): void {
    for (const pending of record.pendingCalls.values()) {
      clearTimeout(pending.timeout)
      pending.reject(new Error(message))
    }

    record.pendingCalls.clear()
  }

  /** Будит вызовы запуска после ready, failed или штатной остановки. */
  private resolveWaiters(record: PluginRecord): void {
    const state = this.toState(record)

    for (const resolve of record.readyWaiters.splice(0)) {
      resolve(state)
    }
  }

  /** Публикует зарегистрированные worker адаптеры и провайдеры в общий реестр ядра. */
  private installAgentRegistrations(
    record: PluginRecord,
    descriptors: readonly WorkerAgentAdapterDescriptor[],
    providers: readonly AgentProviderDefinition[],
  ): void {
    this.clearAgentRegistrations(record, 'Регистрация адаптера заменена')
    if (this.agentRegistry === undefined) {
      return
    }

    for (const provider of providers) {
      record.registrationDisposers.push(
        this.agentRegistry.registerProvider(provider),
      )
    }
    for (const descriptor of descriptors) {
      const adapter = new WorkerAgentAdapter(
        descriptor,
        (message) => record.worker?.postMessage(message),
        this.callTimeoutMs,
      )

      record.agentAdapters.set(descriptor.id, adapter)
      record.registrationDisposers.push(
        this.agentRegistry.registerAdapter(adapter),
      )
    }
  }

  /** Снимает адаптеры остановленного worker и завершает их активные ходы ошибкой. */
  private clearAgentRegistrations(record: PluginRecord, reason: string): void {
    for (const adapter of record.agentAdapters.values()) {
      adapter.fail(reason)
    }
    record.agentAdapters.clear()
    for (const dispose of record.registrationDisposers.splice(0)) {
      dispose()
    }
  }
}

/** Отличает сообщения агентского моста от обычных результатов плагинных команд. */
function isWorkerAgentOutput(
  message: WorkerOutput,
): message is WorkerAgentOutput {
  return message.type.startsWith('agent')
}
