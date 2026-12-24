import type { Dirent } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { parsePluginManifest } from '../contracts/manifest'
import type {
  ServerPluginDescriptor,
  ServerPluginDiscoveryIssue,
} from '../contracts/server'

export interface ServerPluginCatalog {
  readonly issues: readonly ServerPluginDiscoveryIssue[]
  readonly plugins: readonly ServerPluginDescriptor[]
}

/** Читает установленные манифесты и создаёт описания серверных точек входа. */
export const discoverServerPlugins = async (
  pluginsRoot = resolve('plugins'),
): Promise<ServerPluginCatalog> => {
  const plugins: ServerPluginDescriptor[] = []
  const issues: ServerPluginDiscoveryIssue[] = []
  let entries: Dirent[]

  try {
    entries = await readdir(pluginsRoot, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { plugins, issues }
    }
    throw error
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue
    }

    const pluginRoot = join(pluginsRoot, entry.name)
    const manifestPath = join(pluginRoot, 'plugin.json')

    try {
      const source = await readFile(manifestPath, 'utf8')
      const manifest = parsePluginManifest(
        JSON.parse(source) as unknown,
        manifestPath,
      )

      if (manifest.server !== undefined) {
        plugins.push({
          manifest,
          entryUrl: pathToFileURL(resolve(pluginRoot, manifest.server)).href,
        })
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        continue
      }

      issues.push({
        pluginId: entry.name,
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return {
    plugins: plugins.sort((left, right) =>
      left.manifest.id.localeCompare(right.manifest.id),
    ),
    issues,
  }
}
