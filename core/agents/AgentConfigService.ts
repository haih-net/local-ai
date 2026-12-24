import { randomUUID } from 'node:crypto'
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { Knex } from 'knex'

import {
  AgentConfigError,
  parseAgentConfigText,
  serializeAgentConfig,
  validateAgentConfigDocument,
  type AgentConfigDocument,
} from './agentConfig'
import { defaultAgentConfigText } from './agentConfigSchema'
import {
  GLOBAL_CONFIG_FOLDER,
  resolveConfigurationPaths,
  validateConfigurationFolder,
} from './agentPaths'

/** Переиспользуемая конфигурация Codex, от которой могут работать несколько агентов. */
export interface AgentConfiguration {
  readonly id: string
  readonly name: string
  /** Для глобальной конфигурации — `.codex`, для локальной — null. */
  readonly folder: string | null
  readonly createdAt: string
  readonly updatedAt: string
}

/** Содержимое config.toml конфигурации для редактора настроек. */
export interface AgentConfigState {
  readonly exists: boolean
  readonly configText: string
  readonly config: AgentConfigDocument
  readonly issues: readonly string[]
}

/** Конфигурация вместе с разобранным содержимым файла config.toml. */
export interface AgentConfigurationView {
  readonly configuration: AgentConfiguration
  readonly state: AgentConfigState
  readonly filePath: string
}

/** Команда создания переиспользуемой конфигурации. */
export interface CreateAgentConfigCommand {
  readonly name: string
  readonly folder?: string | null
  readonly config?: unknown
  readonly configText?: string
}

/** Команда изменения имени и содержимого конфигурации. */
export interface UpdateAgentConfigCommand {
  readonly name?: string
  readonly config?: unknown
  readonly configText?: string
}

/** Коды ошибок сервиса конфигураций, которые понимает GraphQL-контур. */
export type AgentConfigServiceErrorCode =
  | 'agent_config_not_found'
  | 'agent_config_in_use'
  | 'agent_config_folder_invalid'
  | 'agent_config_folder_taken'
  | 'validation'

/** Ошибка операций с конфигурациями с нормализованным кодом. */
export class AgentConfigServiceError extends Error {
  /** Сохраняет код ошибки для GraphQL и клиентов. */
  constructor(
    readonly code: AgentConfigServiceErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'AgentConfigServiceError'
  }
}

/** Параметры сервиса конфигураций: подключение к БД и корень проекта. */
export interface AgentConfigServiceOptions {
  readonly database: Knex
  readonly rootDirectory: string
  readonly createId?: () => string
  readonly now?: () => Date
}

/** Проверяет существование файла по указанному пути. */
async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

/** Проверяет код ошибки файловой системы. */
function fileErrorCode(error: unknown): string | undefined {
  if (
    error !== null &&
    typeof error === 'object' &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    return error.code
  }
  return undefined
}

/** Достаёт список нарушений из ошибки конфигурации. */
function configIssues(error: unknown): readonly string[] {
  if (error instanceof AgentConfigError) {
    return error.issues
  }
  return [
    error instanceof Error ? error.message : 'Не удалось прочитать config.toml',
  ]
}

/** Проверяет, что конфигурация содержит модель и настроенного для неё провайдера. */
function isUsableConfig(document: AgentConfigDocument): boolean {
  const model = document.model
  const provider = document.model_provider
  if (typeof model !== 'string' || model.trim().length === 0) {
    return false
  }
  if (typeof provider !== 'string' || provider.trim().length === 0) {
    return false
  }
  const providers = document.model_providers
  if (
    providers === undefined ||
    typeof providers !== 'object' ||
    providers === null ||
    Array.isArray(providers)
  ) {
    return false
  }
  const selected = (providers as Readonly<Record<string, unknown>>)[provider]
  return (
    selected !== undefined &&
    typeof selected === 'object' &&
    !Array.isArray(selected)
  )
}

/** Управляет переиспользуемыми конфигурациями Codex и их файлами config.toml. */
export class AgentConfigService {
  private readonly database: Knex
  private readonly rootDirectory: string
  private readonly createId: () => string
  private readonly now: () => Date

  /** Сохраняет подключение к БД и корень проекта для расчёта путей. */
  constructor(options: AgentConfigServiceOptions) {
    this.database = options.database
    this.rootDirectory = options.rootDirectory
    this.createId = options.createId ?? randomUUID
    this.now = options.now ?? (() => new Date())
  }

  /** Возвращает путь к каталогу профиля конфигурации. */
  directory(configuration: Pick<AgentConfiguration, 'id' | 'folder'>): string {
    return resolveConfigurationPaths(this.rootDirectory, configuration).home
  }

  /** Возвращает путь к файлу config.toml конфигурации. */
  filePath(configuration: Pick<AgentConfiguration, 'id' | 'folder'>): string {
    return join(this.directory(configuration), 'config.toml')
  }

  /** Возвращает все конфигурации по порядку создания. */
  async list(): Promise<readonly AgentConfiguration[]> {
    return this.database<AgentConfiguration>('agent_configs')
      .select('id', 'name', 'folder', 'createdAt', 'updatedAt')
      .orderBy('createdAt', 'asc')
  }

  /** Возвращает конфигурацию по идентификатору или undefined. */
  async get(id: string): Promise<AgentConfiguration | undefined> {
    const row = await this.database<AgentConfiguration>('agent_configs')
      .select('id', 'name', 'folder', 'createdAt', 'updatedAt')
      .where({ id })
      .first()

    return row
  }

  /** Возвращает конфигурацию или сообщает, что она не найдена. */
  async require(id: string): Promise<AgentConfiguration> {
    const configuration = await this.get(id)
    if (configuration === undefined) {
      throw new AgentConfigServiceError(
        'agent_config_not_found',
        `Конфигурация ${id} не найдена`,
      )
    }
    return configuration
  }

  /** Читает и проверяет config.toml конфигурации. */
  async readState(
    configuration: Pick<AgentConfiguration, 'id' | 'folder'>,
  ): Promise<AgentConfigState> {
    const configPath = this.filePath(configuration)
    let configText: string
    try {
      configText = await readFile(configPath, 'utf8')
    } catch (error) {
      if (fileErrorCode(error) === 'ENOENT') {
        return { exists: false, configText: '', config: {}, issues: [] }
      }
      throw error
    }

    try {
      const config = parseAgentConfigText(configText)
      return { exists: true, configText, config, issues: [] }
    } catch (error) {
      return {
        exists: true,
        configText,
        config: {},
        issues: configIssues(error),
      }
    }
  }

  /** Загружает разобранные config.toml конфигураций для синхронизации пула агентов. */
  async documents(
    configurations: readonly AgentConfiguration[] = [],
  ): Promise<ReadonlyMap<string, AgentConfigDocument>> {
    const list =
      configurations.length === 0 ? await this.list() : configurations

    const entries = await Promise.all(
      list.map(async (configuration) => {
        try {
          const state = await this.readState(configuration)
          return [configuration.id, state.config] as const
        } catch {
          return [configuration.id, {}] as const
        }
      }),
    )

    return new Map(entries)
  }

  /** Возвращает конфигурацию вместе с разобранным содержимым её файла. */
  async view(
    configuration: AgentConfiguration,
  ): Promise<AgentConfigurationView> {
    return {
      configuration,
      state: await this.readState(configuration),
      filePath: this.filePath(configuration),
    }
  }

  /** Создаёт конфигурацию и записывает её config.toml; без текста берётся рабочий шаблон. */
  async create(command: CreateAgentConfigCommand): Promise<AgentConfiguration> {
    const name = this.validateName(command.name)
    const folder = this.validateFolder(command.folder)
    await this.ensureFolderAvailable(folder)
    const configText = this.prepareConfigText(command) ?? defaultAgentConfigText
    const timestamp = this.now().toISOString()
    const configuration: AgentConfiguration = {
      id: this.createId(),
      name,
      folder,
      createdAt: timestamp,
      updatedAt: timestamp,
    }

    await this.database('agent_configs').insert(configuration)
    try {
      await mkdir(this.directory(configuration), {
        recursive: true,
        mode: 0o700,
      })
      await writeFile(this.filePath(configuration), configText, 'utf8')
    } catch (error) {
      await this.database('agent_configs').where({ id: configuration.id }).del()
      throw error
    }
    return configuration
  }

  /** Меняет имя и при необходимости перезаписывает config.toml конфигурации. */
  async update(
    id: string,
    command: UpdateAgentConfigCommand,
  ): Promise<AgentConfiguration> {
    const existing = await this.require(id)
    const name =
      command.name === undefined
        ? existing.name
        : this.validateName(command.name)

    const configText = this.prepareConfigText(command)
    const updated: AgentConfiguration = {
      ...existing,
      name,
      updatedAt: this.now().toISOString(),
    }

    if (configText !== undefined) {
      await mkdir(this.directory(existing), { recursive: true, mode: 0o700 })
      await writeFile(this.filePath(existing), configText, 'utf8')
    }

    await this.database('agent_configs')
      .where({ id })
      .update({ name: updated.name, updatedAt: updated.updatedAt })
    return updated
  }

  /** Удаляет конфигурацию, только если от неё не работает ни один агент. */
  async delete(id: string): Promise<AgentConfiguration> {
    const configuration = await this.require(id)
    const usage = await this.database('agents')
      .where({ configId: id })
      .count<{ readonly count: number | string }[]>({ count: '*' })
      .first()

    const count = Number(usage?.count ?? 0)
    if (count > 0) {
      throw new AgentConfigServiceError(
        'agent_config_in_use',
        `Конфигурацию использует агентов: ${String(count)}. Сначала переключите их на другую конфигурацию`,
      )
    }

    await this.database('agent_configs').where({ id }).del()
    if (configuration.folder !== GLOBAL_CONFIG_FOLDER) {
      await rm(this.directory(configuration), { recursive: true, force: true })
    }
    return configuration
  }

  /** Возвращает рабочий шаблон или валидный существующий config.toml для мастера. */
  async configDraft(folder?: string | null): Promise<AgentConfigState> {
    if (folder !== undefined && folder !== null) {
      const folderError = validateConfigurationFolder(folder)
      if (folderError !== undefined) {
        throw new AgentConfigServiceError(
          'agent_config_folder_invalid',
          folderError,
        )
      }
      if (folder.trim() === GLOBAL_CONFIG_FOLDER) {
        const configPath = join(
          resolveConfigurationPaths(this.rootDirectory, {
            id: '',
            folder: GLOBAL_CONFIG_FOLDER,
          }).home,
          'config.toml',
        )

        if (await fileExists(configPath)) {
          const configText = await readFile(configPath, 'utf8')
          try {
            const config = parseAgentConfigText(configText)
            if (isUsableConfig(config)) {
              return { exists: true, configText, config, issues: [] }
            }
          } catch (error) {
            return {
              exists: true,
              configText,
              config: {},
              issues: configIssues(error),
            }
          }
        }
      }
    }

    return {
      exists: false,
      configText: defaultAgentConfigText,
      config: parseAgentConfigText(defaultAgentConfigText),
      issues: [],
    }
  }

  /** Проверяет и нормализует расположение конфигурации. */
  private validateFolder(folder: string | null | undefined): string | null {
    const folderError = validateConfigurationFolder(folder)
    if (folderError !== undefined) {
      throw new AgentConfigServiceError(
        'agent_config_folder_invalid',
        folderError,
      )
    }
    return folder === GLOBAL_CONFIG_FOLDER ? GLOBAL_CONFIG_FOLDER : null
  }

  /** Не даёт создать две глобальные конфигурации с папкой .codex. */
  private async ensureFolderAvailable(folder: string | null): Promise<void> {
    if (folder !== GLOBAL_CONFIG_FOLDER) {
      return
    }
    const existing = await this.database<AgentConfiguration>('agent_configs')
      .select('id', 'name', 'folder', 'createdAt', 'updatedAt')
      .where({ folder })
      .first()

    if (existing !== undefined) {
      throw new AgentConfigServiceError(
        'agent_config_folder_taken',
        `Глобальная конфигурация ${GLOBAL_CONFIG_FOLDER} уже существует`,
      )
    }
  }

  /** Проверяет и нормализует имя конфигурации. */
  private validateName(rawName: string): string {
    const name = rawName.trim()
    if (name.length === 0) {
      throw new AgentConfigServiceError(
        'validation',
        'Укажите название конфигурации',
      )
    }
    if (name.length > 200) {
      throw new AgentConfigServiceError(
        'validation',
        'Название конфигурации не должно превышать 200 символов',
      )
    }
    return name
  }

  /** Превращает вход конфигурации в текст для записи в config.toml. */
  private prepareConfigText(command: {
    readonly config?: unknown
    readonly configText?: string
  }): string | undefined {
    if (command.config !== undefined && command.configText !== undefined) {
      throw new AgentConfigServiceError(
        'validation',
        'Передайте либо config, либо configText, но не оба сразу',
      )
    }
    if (command.configText !== undefined) {
      parseAgentConfigText(command.configText)
      return command.configText
    }
    if (command.config !== undefined) {
      const document = validateAgentConfigDocument(command.config)
      return serializeAgentConfig(document)
    }
    return undefined
  }
}
