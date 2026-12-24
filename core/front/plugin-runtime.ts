import type {
  FrontPluginActivationContext,
  FrontPluginContributions,
  FrontPluginEntry,
  FrontPluginIssue,
  FrontPluginSnapshot,
  RootProviderRegistrationOptions,
  SystemAppDefinition,
  SystemShellProps,
} from '../contracts/front'
import type { ComponentType, ReactNode } from 'react'
import type {
  RegisteredSystemApp,
  FrontRootProvider,
  SystemShellRegistration,
} from '../contracts/front'

/** Начальный снимок ядра без подключённых плагинов. */
export const EMPTY_FRONT_PLUGIN_CONTRIBUTIONS: FrontPluginContributions = {
  providers: [],
  systemApps: [],
}

interface MutableFrontPluginContributions {
  providers: FrontRootProvider[]
  shell?: SystemShellRegistration
  systemApps: Array<RegisteredSystemApp>
}

/** Извлекает понятное сообщение из произвольного результата отклонения. */
const formatError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

/** Копирует снимок вкладов, чтобы плагин не мог менять зафиксированное состояние. */
const cloneContributions = (
  contributions: FrontPluginContributions,
): MutableFrontPluginContributions => ({
  providers: [...contributions.providers],
  ...(contributions.shell === undefined ? {} : { shell: contributions.shell }),
  systemApps: [...contributions.systemApps],
})

/** Проверяет регистрации одного плагина до их атомарного применения. */
class FrontPluginTransaction {
  readonly issues: FrontPluginIssue[] = []
  private nextProviderId = 0

  /** Создаёт изменяемую копию текущих вкладов для изолированной активации. */
  constructor(
    private readonly pluginId: string,
    private readonly contributions: MutableFrontPluginContributions,
  ) {}

  /** Создаёт API, доступное только активирующемуся плагину. */
  createContext(): FrontPluginActivationContext {
    return {
      registerRootProvider: this.registerRootProvider,
      registerSystemApp: this.registerSystemApp,
      registerSystemShell: this.registerSystemShell,
      reportWarning: (message): void => {
        this.issues.push({ pluginId: this.pluginId, message })
      },
    }
  }

  /** Фиксирует изменения только после успешного завершения активации. */
  commit(target: { contributions: FrontPluginContributions }): void {
    target.contributions = cloneContributions(this.contributions)
  }

  /** Добавляет корневой provider без замены уже занятых вкладов. */
  private readonly registerRootProvider = (
    component: ComponentType<{ children: ReactNode }>,
    options: RootProviderRegistrationOptions = {},
  ): void => {
    const provider: FrontRootProvider = {
      id: `${this.pluginId}:provider:${this.nextProviderId}`,
      component,
      sourcePluginId: this.pluginId,
      priority: options.priority ?? 0,
    }

    this.nextProviderId += 1
    this.contributions.providers.push(provider)
  }

  /** Добавляет системное приложение и запрещает неоднозначные идентификаторы. */
  private readonly registerSystemApp = (
    definition: SystemAppDefinition,
  ): void => {
    if (this.contributions.systemApps.some((app) => app.id === definition.id)) {
      throw new Error(
        `Приложение с идентификатором ${definition.id} уже зарегистрировано`,
      )
    }

    this.contributions.systemApps.push({
      ...definition,
      sourcePluginId: this.pluginId,
    })
  }

  /** Подключает единственную системную оболочку в текущем наборе плагинов. */
  private readonly registerSystemShell = (
    component: ComponentType<SystemShellProps>,
  ): void => {
    if (this.contributions.shell !== undefined) {
      throw new Error('Системная оболочка уже зарегистрирована другим плагином')
    }

    const shell: SystemShellRegistration = {
      component,
      sourcePluginId: this.pluginId,
    }

    this.contributions.shell = shell
  }
}

interface OrderedEntries {
  readonly entries: FrontPluginEntry[]
  readonly issues: FrontPluginIssue[]
  readonly invalidPluginIds: Set<string>
}

/** Упорядочивает плагины по зависимостям и исключает циклы и отсутствующие зависимости. */
const orderFrontPluginEntries = (
  entries: readonly FrontPluginEntry[],
): OrderedEntries => {
  const byId = new Map<string, FrontPluginEntry>()
  const issues: FrontPluginIssue[] = []
  const invalidPluginIds = new Set<string>()
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const ordered: FrontPluginEntry[] = []

  for (const entry of entries) {
    if (byId.has(entry.manifest.id)) {
      issues.push({
        pluginId: entry.manifest.id,
        message: 'Обнаружен повторный манифест с тем же идентификатором',
      })
      invalidPluginIds.add(entry.manifest.id)
      continue
    }

    byId.set(entry.manifest.id, entry)
  }

  /** Обходит зависимости и добавляет плагин после всех его оснований. */
  const visit = (pluginId: string): void => {
    if (visited.has(pluginId)) {
      return
    }

    if (visiting.has(pluginId)) {
      issues.push({
        pluginId,
        message: 'Обнаружена циклическая зависимость плагинов',
      })
      invalidPluginIds.add(pluginId)
      return
    }

    const entry = byId.get(pluginId)

    if (entry === undefined) {
      return
    }

    visiting.add(pluginId)

    for (const dependencyId of entry.manifest.dependencies) {
      if (!byId.has(dependencyId)) {
        issues.push({
          pluginId,
          message: `Не установлен плагин ${dependencyId}, необходимый для запуска`,
        })
        invalidPluginIds.add(pluginId)
        continue
      }

      visit(dependencyId)

      if (invalidPluginIds.has(dependencyId)) {
        invalidPluginIds.add(pluginId)
      }
    }

    visiting.delete(pluginId)
    visited.add(pluginId)

    if (!invalidPluginIds.has(pluginId)) {
      ordered.push(entry)
    }
  }

  for (const entry of byId.values()) {
    visit(entry.manifest.id)
  }

  return { entries: ordered, issues, invalidPluginIds }
}

/** Запускает доступные фронтовые плагины, сохраняя работоспособность ядра при сбоях. */
export const activateFrontPlugins = async (
  entries: readonly FrontPluginEntry[],
  revision = 0,
): Promise<FrontPluginSnapshot> => {
  const ordered = orderFrontPluginEntries(entries)
  const activation: { contributions: FrontPluginContributions } = {
    contributions: cloneContributions(EMPTY_FRONT_PLUGIN_CONTRIBUTIONS),
  }

  const activePluginIds: string[] = []
  const issues = [...ordered.issues]
  const failedPluginIds = new Set(ordered.invalidPluginIds)

  for (const entry of ordered.entries) {
    const failedDependency = entry.manifest.dependencies.find((dependencyId) =>
      failedPluginIds.has(dependencyId),
    )

    if (failedDependency !== undefined) {
      failedPluginIds.add(entry.manifest.id)
      issues.push({
        pluginId: entry.manifest.id,
        message: `Запуск пропущен: не активирован плагин ${failedDependency}`,
      })
      continue
    }

    const transaction = new FrontPluginTransaction(
      entry.manifest.id,
      cloneContributions(activation.contributions),
    )

    try {
      const module = await entry.load(revision)

      if (module.default.id !== entry.manifest.id) {
        throw new Error(
          `Экспорт плагина ${module.default.id} не совпадает с манифестом ${entry.manifest.id}`,
        )
      }

      await module.default.activate(transaction.createContext())
      transaction.commit(activation)
      issues.push(...transaction.issues)
      activePluginIds.push(entry.manifest.id)
    } catch (error) {
      failedPluginIds.add(entry.manifest.id)
      issues.push({
        pluginId: entry.manifest.id,
        message: formatError(error),
      })
    }
  }

  return {
    activePluginIds,
    contributions: activation.contributions,
    issues,
    revision,
  }
}

/** Оборачивает дерево зарегистрированными provider-плагинами от внешнего к внутреннему. */
export const wrapWithFrontProviders = (
  content: ReactNode,
  contributions: FrontPluginContributions,
  createBoundary: (
    content: ReactNode,
    provider: FrontRootProvider,
  ) => ReactNode,
): ReactNode =>
  [...contributions.providers]
    .sort((left, right) => left.priority - right.priority)
    .reduceRight(
      (children, provider) => createBoundary(children, provider),
      content,
    )
