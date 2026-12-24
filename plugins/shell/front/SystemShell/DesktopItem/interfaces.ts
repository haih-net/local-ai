import type { DesktopShortcutItem } from '../interfaces'

/** Свойства ярлыка рабочего стола с контекстным меню. */
export interface SystemShellDesktopItemProps {
  readonly item: DesktopShortcutItem
  readonly onOpen: (item: DesktopShortcutItem) => void
  readonly onOpenMenu: (item: DesktopShortcutItem, x: number, y: number) => void
}
