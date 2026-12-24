import type {
  AgentAdapter,
  AgentCapabilities,
  AgentProvider,
  AgentProviderDefinition,
} from './contracts'

/** Сверяет реестр адаптеров и провайдеров и сообщает только реально доступные провайдеры. */
export class AgentRegistry {
  private readonly adapters = new Map<string, AgentAdapter>()
  private readonly providers = new Map<string, AgentProviderDefinition>()
  private readonly listeners = new Set<() => void>()

  /** Регистрирует адаптер; повторная загрузка версии заменяет прежнюю реализацию. */
  registerAdapter(adapter: AgentAdapter): () => void {
    this.adapters.set(adapter.id, adapter)
    this.notify()

    return () => {
      if (this.adapters.get(adapter.id) === adapter) {
        this.adapters.delete(adapter.id)
        this.notify()
      }
    }
  }

  /** Регистрирует описание провайдера, не подменяя отсутствующий адаптер имитацией. */
  registerProvider(provider: AgentProviderDefinition): () => void {
    this.providers.set(provider.id, provider)
    this.notify()

    return () => {
      if (this.providers.get(provider.id) === provider) {
        this.providers.delete(provider.id)
        this.notify()
      }
    }
  }

  /** Возвращает адаптер по его стабильному идентификатору. */
  getAdapter(adapterId: string): AgentAdapter | undefined {
    return this.adapters.get(adapterId)
  }

  /** Возвращает описание провайдера и его текущую доступность. */
  getProvider(providerId: string): AgentProvider | undefined {
    const provider = this.providers.get(providerId)
    return provider === undefined ? undefined : this.withAvailability(provider)
  }

  /** Возвращает каталог провайдеров; недоступные остаются видны с явной причиной. */
  listProviders(): readonly AgentProvider[] {
    return [...this.providers.values()]
      .map((provider) => this.withAvailability(provider))
      .sort((left, right) => left.id.localeCompare(right.id))
  }

  /** Подписывает runtime на появление и исчезновение адаптеров или провайдеров. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Добавляет к статическому описанию причину недоступности на текущем ядре. */
  private withAvailability(provider: AgentProviderDefinition): AgentProvider {
    const adapter = this.adapters.get(provider.adapterId)

    if (adapter === undefined) {
      return {
        ...provider,
        available: false,
        unavailableReason: `Адаптер ${provider.adapterId} не зарегистрирован`,
      }
    }

    if (!sameCapabilities(provider.capabilities, adapter.capabilities)) {
      return {
        ...provider,
        available: false,
        unavailableReason:
          'Заявленные возможности провайдера не совпадают с адаптером',
      }
    }

    return { ...provider, available: true }
  }

  /** Уведомляет подписчиков о смене состава реестра. */
  private notify(): void {
    for (const listener of this.listeners) {
      listener()
    }
  }
}

/** Сравнивает все флаги возможностей, чтобы runtime не обещал недоступные действия. */
function sameCapabilities(
  left: AgentCapabilities,
  right: AgentCapabilities,
): boolean {
  return (
    left.continuation === right.continuation &&
    left.cancellation === right.cancellation &&
    left.toolCalls === right.toolCalls &&
    left.approvals === right.approvals &&
    left.userInput === right.userInput
  )
}
