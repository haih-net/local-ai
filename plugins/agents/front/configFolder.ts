/** Папка глобальной конфигурации Codex в корне проекта. */
export const GLOBAL_CONFIG_FOLDER = '.codex'

/** Коротко описывает расположение конфигурации для интерфейса. */
export function describeConfigFolder(folder: string | null): string {
  return folder === GLOBAL_CONFIG_FOLDER
    ? 'Глобально · .codex'
    : 'Локально · storage/configs'
}
