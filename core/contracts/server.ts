import type { PluginManifest } from './manifest'
import type { AgentAdapter, AgentProviderDefinition } from '../agents/contracts'

/** Значение, которое допускается передавать через границу серверного плагина. */
export type PluginJsonValue =
  | boolean
  | number
  | string
  | null
  | readonly PluginJsonValue[]
  | { readonly [key: string]: PluginJsonValue }

/** Обработчик команды, доступной ядру через единый GraphQL-контракт. */
export type PluginCommandHandler = (
  input: PluginJsonValue,
) => PluginJsonValue | Promise<PluginJsonValue>

/** API, который получает серверный плагин при активации в изолированном worker. */
export interface ServerPluginActivationContext {
  readonly registerCommand: (
    name: string,
    handler: PluginCommandHandler,
  ) => void
  readonly registerAgentAdapter: (adapter: AgentAdapter) => void
  readonly registerAgentProvider: (provider: AgentProviderDefinition) => void
}

export type {
  AgentAdapter,
  AgentAdapterEvent,
  AgentCapabilities,
  AgentContextUsage,
  AgentError,
  AgentExecutionContext,
  AgentJsonValue,
  AgentProviderConfigField,
  AgentProviderDefinition,
  AgentRequestResponse,
  AgentTokenUsage,
  AgentTurnHandle,
  AgentTurnInput,
  AgentTurnResult,
} from '../agents/contracts'

/** Публичный контракт серверной части плагина. */
export interface ServerPlugin {
  readonly id: string
  readonly activate: (
    context: ServerPluginActivationContext,
  ) => void | Promise<void>
  readonly deactivate?: () => void | Promise<void>
}

/** Состояния жизненного цикла серверного плагина. */
export type ServerPluginStatus = 'stopped' | 'starting' | 'ready' | 'failed'

/** Наблюдаемое ядром состояние серверного плагина. */
export interface ServerPluginState {
  readonly id: string
  readonly name: string
  readonly version: string
  readonly status: ServerPluginStatus
  readonly commands: readonly string[]
  readonly error?: string
  readonly updatedAt: string
}

/** Описание серверной точки входа, найденной по установленному манифесту. */
export interface ServerPluginDescriptor {
  readonly manifest: PluginManifest
  readonly entryUrl: string
}

/** Ошибка каталога, не позволившая подключить один из установленных плагинов. */
export interface ServerPluginDiscoveryIssue {
  readonly pluginId: string
  readonly message: string
}
