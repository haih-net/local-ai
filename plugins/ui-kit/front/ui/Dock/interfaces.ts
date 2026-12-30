import type { ReactNode } from 'react'

/** Свойства вертикального дока с иконками приложений. */
export interface DockProps {
  /** Кнопки приложений в доке. */
  children?: ReactNode
  /** Доступное имя области дока для экранных дикторов. */
  label?: string
}
