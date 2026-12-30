import { readFile, readdir } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'

import { FRONT_CHANGED_EVENT } from '../contracts/front.ts'
import { parsePluginManifest } from '../contracts/manifest.ts'
import type { Plugin } from 'vite'

const PLUGINS_ROOT = resolve('plugins')
const VIRTUAL_MODULE_ID = 'virtual:local-ai/front-plugins'
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`
const PROTECTED_SERVER_DIRECTORIES = [
  'core/server',
  'core/agents',
  'core/codex',
]

const PROTECTED_ROOT_FILES = new Set([
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
])

/** Каталоги исходников интерфейса, изменения которых предлагают обновление. */
const FRONT_DIRECTORIES = ['front', 'core/front', 'plugins']

/** Файлы тестов и историй не влияют на работающий интерфейс. */
const SKIPPED_SOURCE = /\.(?:test|stories)\.[^/]+$/

/** Собирает изменения пачки файлов в одно предложение обновиться. */
const CHANGE_DEBOUNCE_MS = 100

/** Проверяет, что изменение файла не должно перезапускать Vite и основной сервер. */
export const isCoreWatchIgnored = (
  filePath: string,
  protectedFiles: ReadonlySet<string>,
  projectRoot = resolve('.'),
): boolean => {
  const absolutePath = resolve(filePath)
  if (protectedFiles.has(absolutePath)) {
    return true
  }

  const relativePath = relative(projectRoot, absolutePath).split(sep).join('/')
  if (relativePath.startsWith('..')) {
    return false
  }

  const baseName = relativePath.split('/').at(-1) ?? ''
  if (
    baseName.startsWith('.env') ||
    baseName.endsWith('.tsbuildinfo') ||
    /^tsconfig.*\.json$/.test(baseName)
  ) {
    return true
  }

  if (PROTECTED_ROOT_FILES.has(relativePath)) {
    return true
  }

  return PROTECTED_SERVER_DIRECTORIES.some(
    (directory) =>
      relativePath === directory || relativePath.startsWith(`${directory}/`),
  )
}

/** Проверяет, относится ли файл к исходникам интерфейса, за которыми следит разработчик. */
export const isFrontSourceFile = (
  filePath: string,
  projectRoot = resolve('.'),
): boolean => {
  const relativePath = relative(projectRoot, resolve(filePath))
    .split(sep)
    .join('/')

  if (relativePath.startsWith('..') || SKIPPED_SOURCE.test(relativePath)) {
    return false
  }

  return FRONT_DIRECTORIES.some(
    (directory) =>
      relativePath === directory || relativePath.startsWith(`${directory}/`),
  )
}

interface DiscoveredFrontPlugin {
  readonly absoluteRoot: string
  readonly entryPath: string
  readonly manifest: ReturnType<typeof parsePluginManifest>
}

/** Читает манифесты и формирует список доступных фронтовых точек входа. */
const discoverFrontPlugins = async (): Promise<DiscoveredFrontPlugin[]> => {
  const directoryEntries = await readdir(PLUGINS_ROOT, { withFileTypes: true })
  const plugins: DiscoveredFrontPlugin[] = []

  for (const directoryEntry of directoryEntries) {
    if (!directoryEntry.isDirectory()) {
      continue
    }

    const absoluteRoot = join(PLUGINS_ROOT, directoryEntry.name)
    const manifestPath = join(absoluteRoot, 'plugin.json')

    try {
      const source = await readFile(manifestPath, 'utf8')
      const manifest = parsePluginManifest(
        JSON.parse(source) as unknown,
        manifestPath,
      )

      if (manifest.front !== undefined) {
        plugins.push({
          absoluteRoot,
          entryPath: resolve(absoluteRoot, manifest.front),
          manifest,
        })
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error
      }
    }
  }

  return plugins.sort((left, right) =>
    left.manifest.id.localeCompare(right.manifest.id),
  )
}

/** Формирует ESM-список фронтовых плагинов, найденных в манифестах. */
const createVirtualModule = (
  plugins: readonly DiscoveredFrontPlugin[],
): string => {
  const entries = plugins.map(({ entryPath, manifest }) => {
    const specifier = `/${relative(resolve('.'), entryPath).split(sep).join('/')}`

    return `  {
    manifest: ${JSON.stringify(manifest)},
    load: () => import(${JSON.stringify(specifier)}),
  }`
  })

  return `export const frontPluginEntries = [\n${entries.join(',\n')}\n]\n`
}

/** Подключает манифесты плагинов к Vite и сообщает об изменениях вместо их применения. */
export const localAiPluginsPlugin = (): Plugin => ({
  name: 'local-ai:plugins',
  resolveId: (id) =>
    id === VIRTUAL_MODULE_ID ? RESOLVED_VIRTUAL_MODULE_ID : null,
  load: async (id) =>
    id === RESOLVED_VIRTUAL_MODULE_ID
      ? createVirtualModule(await discoverFrontPlugins())
      : null,
  configResolved(config) {
    if (config.command !== 'serve' || config.server.watch === null) {
      return
    }

    const protectedFiles = new Set<string>()
    if (config.configFile !== undefined) {
      protectedFiles.add(resolve(config.configFile))
    }
    for (const dependency of config.configFileDependencies) {
      protectedFiles.add(resolve(dependency))
    }

    const existing = config.server.watch?.ignored
    const previous =
      existing === undefined
        ? []
        : Array.isArray(existing)
          ? existing
          : [existing]

    const projectRoot = resolve(config.root)
    const ignoreMatcher = (filePath: string): boolean =>
      isCoreWatchIgnored(filePath, protectedFiles, projectRoot)

    config.server.watch = {
      ...(config.server.watch ?? {}),
      ignored: [...previous, ignoreMatcher],
    }
  },
  handleHotUpdate({ file }) {
    return isFrontSourceFile(file) ? [] : undefined
  },
  configureServer(server) {
    const projectRoot = resolve(server.config.root)
    let timer: NodeJS.Timeout | undefined

    /** Сообщает открытому интерфейсу, что исходники изменились и нужен перезапуск. */
    const notifyFrontChange = (filePath: string): void => {
      if (!isFrontSourceFile(filePath, projectRoot) || timer !== undefined) {
        return
      }

      timer = setTimeout(() => {
        timer = undefined
        server.ws.send({
          type: 'custom',
          event: FRONT_CHANGED_EVENT,
          data: { file: relative(projectRoot, resolve(filePath)) },
        })
      }, CHANGE_DEBOUNCE_MS)

      timer.unref()
    }

    server.watcher.on('all', (_event, filePath) => notifyFrontChange(filePath))
    server.httpServer?.once('close', () => clearTimeout(timer))
  },
})
