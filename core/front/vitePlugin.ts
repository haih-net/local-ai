import { readFile, readdir } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'

import { parsePluginManifest } from '../contracts/manifest.ts'
import { matchesPluginWatch } from '../contracts/watch.ts'
import type { Plugin } from 'vite'

const PLUGINS_ROOT = resolve('plugins')
const VIRTUAL_MODULE_ID = 'virtual:local-ai/front-plugins'
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`
const REVISION_PARAM = 'local-ai-revision'
const IMPORT_PATTERN = /(\b(?:from|import)\s*(?:\(\s*)?)(['"])([^'"\n]+)\2/g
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

/** Формирует ESM-описание загрузчиков с ревизией для точечной перезагрузки модулей. */
const createVirtualModule = (
  plugins: readonly DiscoveredFrontPlugin[],
): string => {
  const entries = plugins.map(({ entryPath, manifest }) => {
    const specifier = `/${relative(resolve('.'), entryPath).split(sep).join('/')}`

    return `  {
    manifest: ${JSON.stringify(manifest)},
    load: (revision) => revision === 0
      ? import(${JSON.stringify(specifier)})
      : import(/* @vite-ignore */ \`${specifier}?local-ai-revision=\${revision}\`),
  }`
  })

  return `export const frontPluginEntries = [\n${entries.join(',\n')}\n]\n`
}

/** Извлекает ревизию из идентификатора модуля, перезагружаемого без страницы. */
const readRevision = (id: string): string | undefined => {
  const queryStart = id.indexOf('?')

  if (queryStart === -1) {
    return undefined
  }

  return (
    new URLSearchParams(id.slice(queryStart + 1)).get(REVISION_PARAM) ??
    undefined
  )
}

/** Добавляет ревизию к импорту, чтобы браузер не взял изменённый модуль из кеша. */
const withRevision = (specifier: string, revision: string): string =>
  `${specifier}${specifier.includes('?') ? '&' : '?'}${REVISION_PARAM}=${revision}`

/** Подставляет свежий граф плагина в относительные и публичные межплагинные импорты. */
const rewritePluginImports = (
  source: string,
  revision: string,
  entryByAlias: ReadonlyMap<string, string>,
): string =>
  source.replace(
    IMPORT_PATTERN,
    (match, prefix: string, quote: string, specifier: string) => {
      const pluginAlias = [...entryByAlias.keys()].find(
        (alias) => specifier === alias || specifier.startsWith(`${alias}/`),
      )

      if (pluginAlias !== undefined) {
        const entryUrl = entryByAlias.get(pluginAlias)

        if (entryUrl !== undefined) {
          return `${prefix}${quote}${withRevision(entryUrl, revision)}${quote}`
        }
      }

      if (specifier.startsWith('./') || specifier.startsWith('../')) {
        return `${prefix}${quote}${withRevision(specifier, revision)}${quote}`
      }

      return match
    },
  )

/** Подключает манифесты плагинов к Vite и изолирует их горячую перезагрузку от ядра. */
export const localAiPluginsPlugin = (): Plugin => ({
  name: 'local-ai:plugins',
  resolveId: (id) =>
    id === VIRTUAL_MODULE_ID ? RESOLVED_VIRTUAL_MODULE_ID : null,
  load: async (id) =>
    id === RESOLVED_VIRTUAL_MODULE_ID
      ? createVirtualModule(await discoverFrontPlugins())
      : null,
  transform: async (source, id) => {
    const revision = readRevision(id)

    if (revision === undefined) {
      return null
    }

    const plugins = await discoverFrontPlugins()
    const entryByAlias = new Map(
      plugins.map((plugin) => {
        const entryUrl = `/${relative(resolve('.'), plugin.entryPath)
          .split(sep)
          .join('/')}`

        return [`@local-ai/${plugin.manifest.id}`, entryUrl] as const
      }),
    )

    const rewritten = rewritePluginImports(source, revision, entryByAlias)

    return rewritten === source ? null : { code: rewritten, map: null }
  },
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
  configureServer(server) {
    /** Находит плагин-владельца изменённого файла и уведомляет только его интерфейс. */
    const notifyPluginChange = (filePath: string): void => {
      const absolutePath = resolve(filePath)
      const pluginDirectory = relative(PLUGINS_ROOT, absolutePath).split(sep)[0]

      if (pluginDirectory === undefined || pluginDirectory.startsWith('..')) {
        return
      }

      const manifestPath = join(PLUGINS_ROOT, pluginDirectory, 'plugin.json')

      void readFile(manifestPath, 'utf8')
        .then((source) => {
          const manifest = parsePluginManifest(
            JSON.parse(source) as unknown,
            manifestPath,
          )

          const pluginPath = relative(
            join(PLUGINS_ROOT, pluginDirectory),
            absolutePath,
          )

          if (matchesPluginWatch(manifest, pluginPath)) {
            server.ws.send({
              type: 'custom',
              event: 'local-ai:plugin-changed',
              data: { pluginId: manifest.id },
            })
          }
        })
        .catch((error: unknown) => {
          server.config.logger.error(
            `Манифест плагина ${manifestPath} не прочитан: ${String(error)}`,
          )
          server.ws.send({
            type: 'custom',
            event: 'local-ai:plugin-changed',
            data: { pluginId: pluginDirectory, invalidManifest: true },
          })
        })
    }

    /** Не допускает штатный полный reload страницы для файлов внутри плагинов. */
    server.watcher.on('change', (filePath) => notifyPluginChange(filePath))
    server.watcher.on('add', (filePath) => notifyPluginChange(filePath))
    server.watcher.on('unlink', (filePath) => notifyPluginChange(filePath))
  },
  handleHotUpdate({ file }) {
    const pluginPath = relative(PLUGINS_ROOT, resolve(file))

    return pluginPath.startsWith('..') ? undefined : []
  },
})
