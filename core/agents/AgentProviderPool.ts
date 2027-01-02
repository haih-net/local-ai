import type { AgentConfigDocument } from './agentConfig'
import type { AgentRegistry } from './AgentRegistry'
import type { AgentConfiguration } from './AgentConfigService'
import type { Agent } from './AgentService'
import { resolveConfigurationPaths } from './agentPaths'
import {
  CoreCodexManager,
  type CoreCodexModelWindowResolver,
} from '../codex/CoreCodexManager'
import { coreCodexCapabilities } from '../codex/CoreCodexAgentAdapter'

/** Параметры пула провайдеров управляемых агентов. */
export interface AgentProviderPoolOptions {
  readonly registry: AgentRegistry
  readonly rootDirectory: string
  /** Возвращает рабочее окно внешней модели по каталогу её провайдера. */
  readonly resolveModelContextWindow?: CoreCodexModelWindowResolver
  readonly codex?: {
    readonly binary?: string
    readonly environment?: NodeJS.ProcessEnv
  }
}

/** Менеджер Codex агента и идентификатор агента-владельца. */
export interface AgentProviderManagerEntry {
  readonly agentId: string
  readonly manager: CoreCodexManager
}

/** Держит по провайдеру и менеджеру Codex на каждого настроенного агента. */
export class AgentProviderPool {
  private readonly registry: AgentRegistry
  private readonly rootDirectory: string
  private readonly codex: AgentProviderPoolOptions['codex']
  private readonly resolveModelContextWindow?: CoreCodexModelWindowResolver
  private readonly managers = new Map<string, CoreCodexManager>()
  private readonly agentConfigs = new Map<string, string>()
  private readonly settings = new Map<string, AgentConfigDocument>()
  private readonly profiles = new Map<string, AgentConfigDocument>()
  private readonly names = new Map<string, string>()
  private readonly providerDisposers = new Map<string, () => void>()

  /** Сохраняет реестр адаптеров и путь к Codex для будущих менеджеров. */
  constructor(options: AgentProviderPoolOptions) {
    this.registry = options.registry
    this.rootDirectory = options.rootDirectory
    this.codex = options.codex
    this.resolveModelContextWindow = options.resolveModelContextWindow
  }

  /** Приводит провайдеров и менеджеров в соответствие актуальному списку агентов. */
  sync(
    agents: readonly Agent[],
    configurations: readonly AgentConfiguration[],
    configurationDocuments: ReadonlyMap<
      string,
      AgentConfigDocument
    > = new Map(),
  ): void {
    const desired = new Map(agents.map((agent) => [agent.id, agent]))
    const configurationsById = new Map(
      configurations.map((configuration) => [configuration.id, configuration]),
    )

    for (const [agentId, manager] of this.managers) {
      if (!desired.has(agentId)) {
        this.providerDisposers.get(agentId)?.()
        this.providerDisposers.delete(agentId)
        this.agentConfigs.delete(agentId)
        this.settings.delete(agentId)
        this.profiles.delete(agentId)
        this.names.delete(agentId)
        this.managers.delete(agentId)
        void manager.close()
      }
    }

    for (const agent of agents) {
      const configuration = configurationsById.get(agent.configId)
      if (configuration === undefined) {
        continue
      }

      const previousConfigId = this.agentConfigs.get(agent.id)
      if (
        previousConfigId !== undefined &&
        previousConfigId !== agent.configId
      ) {
        const previousManager = this.managers.get(agent.id)
        if (previousManager !== undefined) {
          void previousManager.close()
        }
        this.managers.delete(agent.id)
      }

      if (!this.managers.has(agent.id)) {
        this.managers.set(agent.id, this.createManager(configuration))
      }
      this.agentConfigs.set(agent.id, agent.configId)
      this.settings.set(agent.id, agent.settings)
      this.profiles.set(
        agent.id,
        configurationDocuments.get(agent.configId) ?? {},
      )
      this.names.set(agent.id, agent.name)
      this.providerDisposers.get(agent.id)?.()
      const dispose = this.registry.registerProvider({
        id: agent.id,
        title: agent.name,
        description: 'Агент Codex с выбранной конфигурацией',
        adapterId: 'core-codex',
        capabilities: coreCodexCapabilities,
        configFields: [],
      })

      this.providerDisposers.set(agent.id, dispose)
    }
  }

  /** Возвращает менеджер Codex агента по его идентификатору провайдера. */
  managerFor(providerId: string): CoreCodexManager | undefined {
    return this.managers.get(providerId)
  }

  /** Возвращает менеджеры Codex всех настроенных агентов. */
  listManagers(): readonly AgentProviderManagerEntry[] {
    return [...this.managers].map(([agentId, manager]) => ({
      agentId,
      manager,
    }))
  }

  /** Возвращает индивидуальные настройки агента для запроса к Codex. */
  settingsFor(providerId: string): AgentConfigDocument | undefined {
    return this.settings.get(providerId)
  }

  /** Возвращает разобранный config.toml конфигурации агента. */
  profileFor(providerId: string): AgentConfigDocument | undefined {
    return this.profiles.get(providerId)
  }

  /** Возвращает актуальное имя агента по его идентификатору провайдера. */
  nameFor(providerId: string): string | undefined {
    return this.names.get(providerId)
  }

  /** Снимает провайдеров и останавливает все дочерние процессы Codex. */
  async close(): Promise<void> {
    for (const dispose of this.providerDisposers.values()) {
      dispose()
    }
    this.providerDisposers.clear()
    const managers = [...this.managers.values()]
    this.managers.clear()
    this.agentConfigs.clear()
    this.settings.clear()
    this.profiles.clear()
    this.names.clear()
    await Promise.all(managers.map((manager) => manager.close()))
  }

  /** Создаёт менеджер Codex с профилем и рабочим каталогом конфигурации. */
  private createManager(
    configuration: Pick<AgentConfiguration, 'id' | 'folder'>,
  ): CoreCodexManager {
    const paths = resolveConfigurationPaths(this.rootDirectory, configuration)
    return new CoreCodexManager({
      ...(this.codex?.binary === undefined
        ? {}
        : { binary: this.codex.binary }),
      ...(this.codex?.environment === undefined
        ? {}
        : { environment: this.codex.environment }),
      ...(this.resolveModelContextWindow === undefined
        ? {}
        : { resolveModelContextWindow: this.resolveModelContextWindow }),
      homeDirectory: paths.home,
      workingDirectory: paths.workingDirectory,
    })
  }
}
