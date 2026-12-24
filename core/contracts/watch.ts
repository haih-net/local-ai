import type { PluginManifest } from './manifest'

/** Преобразует простой шаблон файла в регулярное выражение для списка исключений. */
const globToRegExp = (pattern: string): RegExp => {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replaceAll('**/', '(?:.*/)?')
    .replaceAll('**', '.*')
    .replaceAll('*', '[^/]*')

  return new RegExp(`^${escaped}$`)
}

/** Проверяет, разрешено ли изменение файла правилами наблюдения плагина. */
export const matchesPluginWatch = (
  manifest: PluginManifest,
  pluginRelativePath: string,
): boolean => {
  const normalizedPath = pluginRelativePath.replaceAll('\\', '/')

  if (normalizedPath === 'plugin.json') {
    return true
  }

  if (manifest.watch === undefined) {
    return false
  }

  const included = manifest.watch.include.some((pattern) => {
    const normalizedPattern = pattern.replace(/\/$/, '')
    return (
      normalizedPath === normalizedPattern ||
      normalizedPath.startsWith(`${normalizedPattern}/`)
    )
  })

  return (
    included &&
    !manifest.watch.ignore.some((pattern) =>
      globToRegExp(pattern).test(normalizedPath),
    )
  )
}
