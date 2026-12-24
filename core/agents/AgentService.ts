import { randomUUID } from 'node:crypto'

import type { Knex } from 'knex'

import {
  validateAgentConfigDocument,
  type AgentConfigDocument,
} from './agentConfig'
import { agentSettingsSchema } from './agentConfigSchema'
import type {
  AgentConfigService,
  AgentConfigState,
  AgentConfiguration,
} from './AgentConfigService'
import {
  GLOBAL_CONFIG_FOLDER,
  resolveConfigurationPaths,
  type AgentPaths,
} from './agentPaths'

/** Управляемый агент — имя, выбранная конфигурация и индивидуальные настройки. */
export interface Agent {
  readonly id: string
  readonly name: string
  readonly configId: string
  /** Индивидуальные переопределения настроек Codex; пустой объект означает «как в конфигурации». */
  readonly settings: AgentConfigDocument
  readonly createdAt: string
  readonly updatedAt: string
}

/** Строка таблицы агентов до разбора JSON-настроек. */
interface AgentRow {
  readonly id: string
  readonly name: string
  readonly configId: string
  readonly settings: string | null
  readonly createdAt: string
  readonly updatedAt: string
}

/** Команда создания нового агента на основе существующей конфигурации. */
export interface CreateAgentCommand {
  readonly name: string
  readonly configId: string
  readonly settings?: unknown
}

/** Команда изменения имени, конфигурации или индивидуальных настроек агента. */
export interface UpdateAgentCommand {
  readonly name?: string
  readonly configId?: string
  readonly settings?: unknown
}

/** Поля агента, которые выбираются из таблицы. */
const AGENT_COLUMNS = [
  'id',
  'name',
  'configId',
  'settings',
  'createdAt',
  'updatedAt',
] as const

/** Коды ошибок сервиса агентов, которые понимает GraphQL-контур. */
export type AgentServiceErrorCode = 'agent_not_configured' | 'validation'

/** Ошибка операций с агентами с нормализованным кодом. */
export class AgentServiceError extends Error {
  /** Сохраняет код ошибки для GraphQL и клиентов. */
  constructor(
    readonly code: AgentServiceErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'AgentServiceError'
  }
}

/** Параметры сервиса агентов: БД, конфигурации и корень проекта. */
export interface AgentServiceOptions {
  readonly database: Knex
  readonly rootDirectory: string
  readonly configService: AgentConfigService
  readonly createId?: () => string
  readonly now?: () => Date
}

/** Разбирает JSON-настройки агента, сохраняя устойчивость к пустым значениям. */
function parseAgentSettings(raw: string | null): AgentConfigDocument {
  if (raw === null || raw.trim().length === 0) {
    return {}
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (
      parsed === null ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed)
    ) {
      return {}
    }
    return parsed as AgentConfigDocument
  } catch {
    return {}
  }
}

/** Читает строку таблицы агентов в типизированную сущность. */
function toAgent(row: AgentRow): Agent {
  return {
    id: row.id,
    name: row.name,
    configId: row.configId,
    settings: parseAgentSettings(row.settings),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

/** Управляет агентами и связывает их с переиспользуемыми конфигурациями Codex. */
export class AgentService {
  private readonly database: Knex
  private readonly rootDirectory: string
  private readonly configService: AgentConfigService
  private readonly createId: () => string
  private readonly now: () => Date

  /** Сохраняет подключение к БД, сервис конфигураций и корень проекта. */
  constructor(options: AgentServiceOptions) {
    this.database = options.database
    this.rootDirectory = options.rootDirectory
    this.configService = options.configService
    this.createId = options.createId ?? randomUUID
    this.now = options.now ?? (() => new Date())
  }

  /** Возвращает всех настроенных агентов по порядку создания. */
  async list(): Promise<readonly Agent[]> {
    const rows = await this.database<AgentRow>('agents')
      .select(...AGENT_COLUMNS)
      .orderBy('createdAt', 'asc')

    return rows.map(toAgent)
  }

  /** Возвращает агента по идентификатору или undefined. */
  async get(id: string): Promise<Agent | undefined> {
    const row = await this.database<AgentRow>('agents')
      .select(...AGENT_COLUMNS)
      .where({ id })
      .first()

    return row === undefined ? undefined : toAgent(row)
  }

  /** Возвращает агента по идентификатору или сообщает, что он не настроен. */
  async require(id: string): Promise<Agent> {
    const agent = await this.get(id)
    if (agent === undefined) {
      throw new AgentServiceError(
        'agent_not_configured',
        `Агент ${id} не настроен`,
      )
    }
    return agent
  }

  /** Вычисляет профиль и рабочий каталог через выбранную конфигурацию. */
  paths(configuration: Pick<AgentConfiguration, 'id' | 'folder'>): AgentPaths {
    return resolveConfigurationPaths(this.rootDirectory, configuration)
  }

  /** Создаёт запись агента на выбранной конфигурации. */
  async create(command: CreateAgentCommand): Promise<Agent> {
    const name = this.validateName(command.name)
    const configuration = await this.configService.require(command.configId)
    const settings = this.validateSettings(command.settings ?? {})
    const timestamp = this.now().toISOString()
    const agent: Agent = {
      id: this.createId(),
      name,
      configId: configuration.id,
      settings,
      createdAt: timestamp,
      updatedAt: timestamp,
    }

    await this.database('agents').insert({
      ...agent,
      settings: JSON.stringify(settings),
    })
    return agent
  }

  /** Меняет имя, конфигурацию или индивидуальные настройки агента. */
  async update(id: string, command: UpdateAgentCommand): Promise<Agent> {
    const existing = await this.require(id)
    const name =
      command.name === undefined
        ? existing.name
        : this.validateName(command.name)

    const configId =
      command.configId === undefined ? existing.configId : command.configId

    const configuration = await this.configService.require(configId)

    const settings =
      command.settings === undefined
        ? existing.settings
        : this.validateSettings(command.settings)

    const updated: Agent = {
      ...existing,
      name,
      configId: configuration.id,
      settings,
      updatedAt: this.now().toISOString(),
    }

    await this.database('agents')
      .where({ id })
      .update({
        name: updated.name,
        configId: updated.configId,
        settings:
          command.settings === undefined
            ? undefined
            : JSON.stringify(updated.settings),
        updatedAt: updated.updatedAt,
      })
    return updated
  }

  /** Удаляет запись агента; конфигурация и её профиль остаются на диске. */
  async delete(id: string): Promise<Agent> {
    const agent = await this.require(id)
    await this.database('agents').where({ id }).delete()
    return agent
  }

  /** Читает config.toml выбранной агентом конфигурации. */
  async readConfig(agent: Agent): Promise<AgentConfigState> {
    const configuration = await this.configService.require(agent.configId)
    return this.configService.readState(configuration)
  }

  /** Назначает legacy-агентам без конфигурации рабочую конфигурацию. */
  async migrateLegacyConfigs(): Promise<number> {
    const legacyRows = await this.database('agents')
      .whereNull('configId')
      .select('id')
      .orderBy('createdAt', 'asc')

    if (legacyRows.length === 0) {
      return 0
    }

    const configurations = await this.configService.list()
    const defaultName = 'Основная конфигурация'
    const existing =
      configurations.find(
        (configuration) => configuration.name === defaultName,
      ) ??
      configurations.find(
        (configuration) => configuration.folder === GLOBAL_CONFIG_FOLDER,
      )

    const configuration =
      existing ??
      (await this.configService.create({
        name: defaultName,
        folder: GLOBAL_CONFIG_FOLDER,
        configText: (await this.configService.configDraft(GLOBAL_CONFIG_FOLDER))
          .configText,
      }))

    await this.database('agents')
      .whereNull('configId')
      .update({ configId: configuration.id })
    return legacyRows.length
  }

  /** Проверяет документ индивидуальных настроек агента по общей схеме. */
  private validateSettings(raw: unknown): AgentConfigDocument {
    try {
      return validateAgentConfigDocument(raw, agentSettingsSchema)
    } catch (error) {
      throw new AgentServiceError(
        'validation',
        error instanceof Error
          ? error.message
          : 'Некорректные индивидуальные настройки агента',
      )
    }
  }

  /** Проверяет и нормализует имя агента. */
  private validateName(rawName: string): string {
    const name = rawName.trim()
    if (name.length === 0) {
      throw new AgentServiceError('validation', 'Укажите имя агента')
    }
    if (name.length > 200) {
      throw new AgentServiceError(
        'validation',
        'Имя агента не должно превышать 200 символов',
      )
    }
    return name
  }
}
