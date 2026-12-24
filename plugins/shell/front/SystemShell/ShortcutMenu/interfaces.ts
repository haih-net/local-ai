import type { DesktopShortcutItem, ShortcutMenuState } from '../interfaces'

/** Свойства контекстного меню ярлыка рабочего стола. */
export interface SystemShellShortcutMenuProps {
  readonly state: ShortcutMenuState
  readonly onOpen: (item: DesktopShortcutItem) => void
  readonly onEdit: (shortcutId: string) => void
  readonly onDelete: (shortcutId: string) => void
  readonly onClose: () => void
}
