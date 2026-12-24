import type { ReactNode } from 'react'

/** Свойства ярлыка приложения на рабочем столе. */
export interface DesktopShortcutProps {
  icon: ReactNode
  label: string
  onOpen: () => void
}
