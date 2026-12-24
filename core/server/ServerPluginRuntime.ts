import { watch, type FSWatcher } from 'chokidar'
import { relative, resolve, sep } from 'node:path'

import type { AgentRegistry } from '../agents/AgentRegistry'
import type { PluginManifest } from '../contracts/manifest'
import { matchesPluginWatch } from '../contracts/watch'
import { discoverServerPlugins } from './discoverServerPlugins'
import { PluginSupervisor } from './PluginSupervisor'

interface RuntimeOptions {
  readonly reloadDelayMs?: number
  readonly watchFiles?: boolean
  readonly agentRegistry?: AgentRegistry
}

/** Управляет каталогом серверных плагинов и их горячей перезагрузкой без рестарта ядра. */
export class ServerPluginRuntime {
  readonly supervisor: PluginSupervisor
  private watcher: FSWatcher | undefined
  private readonly manifests = new Map<string, PluginManifest>()
  private readonly reloadTimers = new Map<string, NodeJS.Timeout>()
  private readonly reloadDelayMs: number
  private readonly watchFiles: boolean
  private readonly pluginsRoot: string

  /** Создаёт остановленный supervisor, пока каталог ещё не прочитан с диска. */
  constructor(pluginsRoot = resolve('plugins'), options: RuntimeOptions = {}) {
    this.pluginsRoot = pluginsRoot
    this.reloadDelayMs = options.reloadDelayMs ?? 150
    this.watchFiles = options.watchFiles ?? true
    this.supervisor = new PluginSupervisor([], [], {
      ...(options.agentRegistry === undefined
        ? {}
        : { agentRegistry: options.agentRegistry }),
    })
  }

  /** Читает установленные плагины, запускает их и включает наблюдение за разрешёнными путями. */
  async start(): Promise<void> {
    try {
      await this.refreshCatalog()
    } catch (error) {
      console.error(
        'Каталог серверных плагинов недоступен; ядро продолжит без них',
        error,
      )
    }

    if (this.watchFiles) {
      this.watcher = watch(this.pluginsRoot, {
        ignoreInitial: true,
        ignored: (path, stats) =>
          this.shouldIgnorePath(path) ||
          (stats?.isDirectory() === true &&
            ['.git', 'node_modules', 'coverage'].includes(
              path.split(sep).at(-1) ?? '',
            )),
      })
      this.watcher.on('all', (_event, path) => this.handleFileEvent(path))
    }

    void this.supervisor.startAll()
  }

  /** Закрывает watcher и worker-процессы при остановке сервера. */
  async close(): Promise<void> {
    for (const timer of this.reloadTimers.values()) {
      clearTimeout(timer)
    }

    this.reloadTimers.clear()
    await this.watcher?.close()
    await this.supervisor.close()
  }

  /** Обновляет каталог после установки, удаления или изменения манифеста. */
  private async refreshCatalog(): Promise<void> {
    const catalog = await discoverServerPlugins(this.pluginsRoot)
    this.manifests.clear()

    for (const descriptor of catalog.plugins) {
      this.manifests.set(descriptor.manifest.id, descriptor.manifest)
    }

    await this.supervisor.replaceCatalog(catalog.plugins, catalog.issues)
  }

  /** Принимает только изменения, разрешённые манифестом конкретного плагина. */
  private handleFileEvent(filePath: string): void {
    const pluginRelativePath = relative(this.pluginsRoot, filePath)
    const parts = pluginRelativePath.split(sep)
    const pluginId = parts[0]

    if (pluginId === undefined || pluginId.startsWith('..')) {
      return
    }

    if (parts.length === 2 && parts[1] === 'plugin.json') {
      this.schedule(pluginId, () => this.refreshCatalog())
      return
    }

    const manifest = this.manifests.get(pluginId)
    const insidePluginPath = parts.slice(1).join('/')

    if (
      manifest?.server !== undefined &&
      matchesPluginWatch(manifest, insidePluginPath)
    ) {
      this.schedule(pluginId, () => this.supervisor.restart(pluginId))
    }
  }

  /** Объединяет серию событий записи файла в одну перезагрузку конкретного плагина. */
  private schedule(key: string, action: () => Promise<unknown>): void {
    const previous = this.reloadTimers.get(key)

    if (previous !== undefined) {
      clearTimeout(previous)
    }

    const timer = setTimeout(() => {
      this.reloadTimers.delete(key)
      void action().catch((error: unknown) => {
        console.error(`Перезагрузка плагина ${key} завершилась ошибкой`, error)
      })
    }, this.reloadDelayMs)

    timer.unref()
    this.reloadTimers.set(key, timer)
  }

  /** Не допускает слежение за служебными каталогами и артефактами проекта. */
  private shouldIgnorePath(path: string): boolean {
    return ['.git', 'node_modules', 'coverage', '.vite'].some((part) =>
      path.split(sep).includes(part),
    )
  }
}
