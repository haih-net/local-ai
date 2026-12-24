/** Вид цели ярлыка рабочего стола. */
export type DesktopShortcutTargetKind = 'app' | 'agent'

/** Сохранённый ярлык рабочего стола. */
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

/** Команда создания ярлыка рабочего стола. */
export interface CreateDesktopShortcutInput {
  readonly title: string
  readonly icon: string
  readonly targetKind: DesktopShortcutTargetKind
  readonly targetId: string
  readonly order?: number
}

/** Команда изменения ярлыка рабочего стола. */
export interface UpdateDesktopShortcutInput {
  readonly title?: string
  readonly icon?: string
  readonly targetKind?: DesktopShortcutTargetKind
  readonly targetId?: string
  readonly order?: number
}

/** Агент, доступный как цель ярлыка рабочего стола. */
export interface DesktopShortcutAgentTarget {
  readonly id: string
  readonly name: string
}
