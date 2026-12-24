/** Версия формата манифеста, которую понимает ядро. */
export const PLUGIN_MANIFEST_VERSION = 1 as const

/** Правила наблюдения за файлами установленного плагина. */
export interface PluginWatchConfig {
  /** Папки и файлы относительно корня плагина, изменения которых запускают перезагрузку. */
  readonly include: readonly string[]
  /** Шаблоны путей, изменения которых не должны перезагружать плагин. */
  readonly ignore: readonly string[]
}

/** Описание установленного плагина, не зависящее от способа его загрузки. */
export interface PluginManifest {
  readonly schemaVersion: typeof PLUGIN_MANIFEST_VERSION
  readonly id: string
  readonly name: string
  readonly version: string
  readonly dependencies: readonly string[]
  readonly front?: string
  readonly server?: string
  readonly watch?: PluginWatchConfig
}

/** Ошибка структуры манифеста с перечнем всех найденных нарушений. */
export class PluginManifestError extends Error {
  /** Сохраняет путь к манифесту и список нарушений для диагностики. */
  constructor(
    readonly manifestPath: string,
    readonly issues: readonly string[],
  ) {
    super(`Некорректный манифест плагина ${manifestPath}: ${issues.join('; ')}`)
    this.name = 'PluginManifestError'
  }
}

const PLUGIN_ID_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

/** Проверяет строковое значение поля манифеста. */
const readRequiredString = (
  value: Record<string, unknown>,
  field: string,
  issues: string[],
): string => {
  const candidate = value[field]

  if (typeof candidate !== 'string' || candidate.trim().length === 0) {
    issues.push(`поле ${field} должно быть непустой строкой`)
    return ''
  }

  return candidate
}

/** Проверяет необязательный путь внутри установленного плагина. */
const readOptionalPath = (
  value: Record<string, unknown>,
  field: string,
  issues: string[],
): string | undefined => {
  const candidate = value[field]

  if (candidate === undefined) {
    return undefined
  }

  if (
    typeof candidate !== 'string' ||
    candidate.startsWith('/') ||
    candidate.includes('..')
  ) {
    issues.push(
      `поле ${field} должно задавать относительный путь внутри плагина`,
    )
    return undefined
  }

  return candidate
}

/** Проверяет массив строковых зависимостей плагина. */
const readDependencies = (
  value: Record<string, unknown>,
  issues: string[],
): readonly string[] => {
  const candidate = value.dependencies ?? []

  if (
    !Array.isArray(candidate) ||
    candidate.some((dependency) => typeof dependency !== 'string')
  ) {
    issues.push('поле dependencies должно быть массивом строк')
    return []
  }

  return [...new Set(candidate)]
}

/** Проверяет необязательную настройку наблюдения за файлами. */
const readWatchConfig = (
  value: Record<string, unknown>,
  issues: string[],
): PluginWatchConfig | undefined => {
  const candidate = value.watch

  if (candidate === undefined) {
    return undefined
  }

  if (typeof candidate !== 'object' || candidate === null) {
    issues.push('поле watch должно быть объектом')
    return undefined
  }

  const watch = candidate as Record<string, unknown>
  const include = watch.include ?? []
  const ignore = watch.ignore ?? []

  if (
    !Array.isArray(include) ||
    include.some((path) => typeof path !== 'string') ||
    !Array.isArray(ignore) ||
    ignore.some((path) => typeof path !== 'string')
  ) {
    issues.push('поля watch.include и watch.ignore должны быть массивами строк')
    return undefined
  }

  return { include, ignore }
}

/** Разбирает и проверяет манифест, отклоняя несовместимые или опасные значения. */
export const parsePluginManifest = (
  value: unknown,
  manifestPath = 'plugin.json',
): PluginManifest => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new PluginManifestError(manifestPath, ['корень должен быть объектом'])
  }

  const record = value as Record<string, unknown>
  const issues: string[] = []
  const schemaVersion = record.schemaVersion
  const id = readRequiredString(record, 'id', issues)
  const name = readRequiredString(record, 'name', issues)
  const version = readRequiredString(record, 'version', issues)
  const dependencies = readDependencies(record, issues)
  const front = readOptionalPath(record, 'front', issues)
  const server = readOptionalPath(record, 'server', issues)
  const watch = readWatchConfig(record, issues)

  if (schemaVersion !== PLUGIN_MANIFEST_VERSION) {
    issues.push(`schemaVersion должен быть равен ${PLUGIN_MANIFEST_VERSION}`)
  }

  if (id && !PLUGIN_ID_PATTERN.test(id)) {
    issues.push('id должен состоять из строчных латинских букв, цифр и дефисов')
  }

  if (dependencies.includes(id)) {
    issues.push('плагин не может зависеть от самого себя')
  }

  if (front === undefined && server === undefined) {
    issues.push('плагин должен иметь хотя бы одну часть: front или server')
  }

  if (issues.length > 0) {
    throw new PluginManifestError(manifestPath, issues)
  }

  return {
    schemaVersion: PLUGIN_MANIFEST_VERSION,
    id,
    name,
    version,
    dependencies,
    ...(front === undefined ? {} : { front }),
    ...(server === undefined ? {} : { server }),
    ...(watch === undefined ? {} : { watch }),
  }
}
