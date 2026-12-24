import { resolve } from 'node:path'

/** Папка глобальной конфигурации Codex в корне проекта. */
export const GLOBAL_CONFIG_FOLDER = '.codex'

/** Каталоги профиля Codex и рабочего пространства конфигурации. */
export interface AgentPaths {
  readonly home: string
  readonly workingDirectory: string
}

/** Проверяет расположение конфигурации: глобальный `.codex` или локальный профиль в storage. */
export function validateConfigurationFolder(
  folder: string | null | undefined,
): string | undefined {
  if (folder === undefined || folder === null) {
    return undefined
  }
  if (folder.length === 0 || folder === GLOBAL_CONFIG_FOLDER) {
    return undefined
  }
  return 'Конфигурация может быть только глобальной (.codex) или локальной'
}

/** Вычисляет каталог профиля Codex и рабочий каталог конфигурации. */
export function resolveConfigurationPaths(
  rootDirectory: string,
  configuration: {
    readonly id: string
    readonly folder: string | null
  },
): AgentPaths {
  if (configuration.folder === GLOBAL_CONFIG_FOLDER) {
    return {
      home: resolve(rootDirectory, GLOBAL_CONFIG_FOLDER),
      workingDirectory: resolve(rootDirectory),
    }
  }
  const directory = resolve(
    rootDirectory,
    'storage',
    'configs',
    configuration.id,
  )

  return {
    home: directory,
    workingDirectory: resolve(directory, 'work'),
  }
}
