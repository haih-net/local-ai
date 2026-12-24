import { randomUUID } from 'node:crypto'

import type { Knex } from 'knex'

import { AgentServiceError, type AgentService } from './AgentService'

/** Вид цели ярлыка рабочего стола. */
export type DesktopShortcutTargetKind = 'app' | 'agent'

/** Ярлык рабочего стола на системное приложение или агента. */
export interface DesktopShortcut {
  readonly id: string
  readonly title: string
  readonly icon: string
  readonly targetKind: DesktopShortcutTargetKind
  readonly targetId: string
  readonly order: number
  readonly createdAt: string
  readonly updatedAt: string
}

interface DesktopShortcutRow {
  readonly id: string
  readonly title: string
  readonly icon: string
  readonly target_kind: string
  readonly target_id: string
  readonly order: number
  readonly createdAt: string
  readonly updatedAt: string
}

/** Команда создания ярлыка рабочего стола. */
export interface CreateDesktopShortcutCommand {
  readonly title: string
  readonly icon: string
  readonly targetKind: DesktopShortcutTargetKind
  readonly targetId: string
  readonly order?: number
}

/** Команда изменения ярлыка рабочего стола. */
export interface UpdateDesktopShortcutCommand {
  readonly title?: string
  readonly icon?: string
  readonly targetKind?: DesktopShortcutTargetKind
  readonly targetId?: string
  readonly order?: number
}

/** Коды ошибок сервиса ярлыков рабочего стола. */
export type DesktopShortcutErrorCode = 'shortcut_not_found' | 'validation'

/** Ошибка операций с ярлыками рабочего стола. */
export class DesktopShortcutError extends Error {
  /** Сохраняет код ошибки для GraphQL и клиентов. */
  constructor(
    readonly code: DesktopShortcutErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'DesktopShortcutError'
  }
}

/** Параметры сервиса ярлыков рабочего стола. */
export interface DesktopShortcutServiceOptions {
  readonly database: Knex
  readonly agentService?: AgentService
  readonly createId?: () => string
  readonly now?: () => Date
}

/** Преобразует строку таблицы в сущность ярлыка. */
function toShortcut(row: DesktopShortcutRow): DesktopShortcut {
  return {
    id: row.id,
    title: row.title,
    icon: row.icon,
    targetKind: row.target_kind === 'agent' ? 'agent' : 'app',
    targetId: row.target_id,
    order: row.order,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

/** Управляет ярлыками рабочего стола в БД. */
export class DesktopShortcutService {
  private readonly database: Knex
  private readonly agentService: AgentService | undefined
  private readonly createId: () => string
  private readonly now: () => Date

  /** Сохраняет подключение к БД и сервис для проверки агентов-целей. */
  constructor(options: DesktopShortcutServiceOptions) {
    this.database = options.database
    this.agentService = options.agentService
    this.createId = options.createId ?? randomUUID
    this.now = options.now ?? (() => new Date())
  }

  /** Возвращает ярлыки в порядке, заданном для рабочего стола. */
  async list(): Promise<readonly DesktopShortcut[]> {
    const rows = await this.database<DesktopShortcutRow>('desktop_shortcuts')
      .select(
        'id',
        'title',
        'icon',
        'target_kind',
        'target_id',
        'order',
        'createdAt',
        'updatedAt',
      )
      .orderBy([
        { column: 'order', order: 'asc' },
        { column: 'createdAt', order: 'asc' },
      ])

    return rows.map(toShortcut)
  }

  /** Создаёт ярлык и назначает ему следующий порядковый номер. */
  async create(
    command: CreateDesktopShortcutCommand,
  ): Promise<DesktopShortcut> {
    const title = this.validateTitle(command.title)
    const icon = this.validateIcon(command.icon)
    const targetKind = this.validateTargetKind(command.targetKind)
    const targetId = await this.validateTarget(targetKind, command.targetId)
    const order = await this.resolveOrder(command.order)

    const timestamp = this.now().toISOString()
    const shortcut: DesktopShortcut = {
      id: this.createId(),
      title,
      icon,
      targetKind,
      targetId,
      order,
      createdAt: timestamp,
      updatedAt: timestamp,
    }

    await this.database('desktop_shortcuts').insert({
      id: shortcut.id,
      title: shortcut.title,
      icon: shortcut.icon,
      target_kind: shortcut.targetKind,
      target_id: shortcut.targetId,
      order: shortcut.order,
      createdAt: shortcut.createdAt,
      updatedAt: shortcut.updatedAt,
    })
    return shortcut
  }

  /** Изменяет переданные поля ярлыка. */
  async update(
    id: string,
    command: UpdateDesktopShortcutCommand,
  ): Promise<DesktopShortcut> {
    const existing = await this.require(id)
    const title =
      command.title === undefined
        ? existing.title
        : this.validateTitle(command.title)

    const icon =
      command.icon === undefined
        ? existing.icon
        : this.validateIcon(command.icon)

    const targetKind =
      command.targetKind === undefined
        ? existing.targetKind
        : this.validateTargetKind(command.targetKind)

    const targetId =
      command.targetId === undefined
        ? existing.targetId
        : await this.validateTarget(targetKind, command.targetId)

    const order =
      command.order === undefined
        ? existing.order
        : this.validateOrder(command.order)

    const updated: DesktopShortcut = {
      ...existing,
      title,
      icon,
      targetKind,
      targetId,
      order,
      updatedAt: this.now().toISOString(),
    }

    await this.database('desktop_shortcuts').where({ id }).update({
      title: updated.title,
      icon: updated.icon,
      target_kind: updated.targetKind,
      target_id: updated.targetId,
      order: updated.order,
      updatedAt: updated.updatedAt,
    })
    return updated
  }

  /** Удаляет ярлык по идентификатору. */
  async delete(id: string): Promise<DesktopShortcut> {
    const existing = await this.require(id)
    await this.database('desktop_shortcuts').where({ id }).del()
    return existing
  }

  /** Удаляет все ярлыки, ссылающиеся на указанную цель. */
  async deleteByTarget(
    targetKind: DesktopShortcutTargetKind,
    targetId: string,
  ): Promise<void> {
    await this.database('desktop_shortcuts')
      .where({ target_kind: targetKind, target_id: targetId })
      .del()
  }

  /** Возвращает ярлык по идентификатору или сообщает, что его нет. */
  async require(id: string): Promise<DesktopShortcut> {
    const row = await this.database<DesktopShortcutRow>('desktop_shortcuts')
      .select(
        'id',
        'title',
        'icon',
        'target_kind',
        'target_id',
        'order',
        'createdAt',
        'updatedAt',
      )
      .where({ id })
      .first()

    if (row === undefined) {
      throw new DesktopShortcutError(
        'shortcut_not_found',
        `Ярлык ${id} не найден`,
      )
    }
    return toShortcut(row)
  }

  /** Проверяет непустой заголовок ярлыка. */
  private validateTitle(rawTitle: string): string {
    const title = rawTitle.trim()
    if (title.length === 0) {
      throw new DesktopShortcutError('validation', 'Укажите название ярлыка')
    }
    if (title.length > 200) {
      throw new DesktopShortcutError(
        'validation',
        'Название ярлыка не должно превышать 200 символов',
      )
    }
    return title
  }

  /** Проверяет имя иконки из набора lucide. */
  private validateIcon(rawIcon: string): string {
    const icon = rawIcon.trim()
    if (!/^[a-z0-9-]+$/.test(icon)) {
      throw new DesktopShortcutError('validation', 'Укажите иконку ярлыка')
    }
    return icon
  }

  /** Проверяет вид цели ярлыка. */
  private validateTargetKind(value: string): DesktopShortcutTargetKind {
    if (value !== 'app' && value !== 'agent') {
      throw new DesktopShortcutError(
        'validation',
        'Цель ярлыка должна быть app или agent',
      )
    }
    return value
  }

  /** Проверяет, что цель ярлыка существует. */
  private async validateTarget(
    kind: DesktopShortcutTargetKind,
    rawTargetId: string,
  ): Promise<string> {
    const targetId = rawTargetId.trim()
    if (targetId.length === 0) {
      throw new DesktopShortcutError('validation', 'Укажите цель ярлыка')
    }
    if (kind === 'agent' && this.agentService !== undefined) {
      const agent = await this.agentService.get(targetId)
      if (agent === undefined) {
        throw new AgentServiceError(
          'agent_not_configured',
          `Агент ${targetId} не настроен`,
        )
      }
    }
    return targetId
  }

  /** Проверяет порядковый номер ярлыка. */
  private validateOrder(order: number): number {
    if (!Number.isInteger(order) || order < 0) {
      throw new DesktopShortcutError(
        'validation',
        'Порядок ярлыка должен быть неотрицательным целым числом',
      )
    }
    return order
  }

  /** Назначает следующий порядковый номер, если он не задан явно. */
  private async resolveOrder(order: number | undefined): Promise<number> {
    if (order !== undefined) {
      return this.validateOrder(order)
    }
    const row = await this.database('desktop_shortcuts')
      .max({ maximum: 'order' })
      .first()

    const raw =
      row !== null && typeof row === 'object' && 'maximum' in row
        ? (row as { maximum: unknown }).maximum
        : null

    const maximum = raw === null || raw === undefined ? -1 : Number(raw)
    return Number.isFinite(maximum) ? maximum + 1 : 0
  }
}
