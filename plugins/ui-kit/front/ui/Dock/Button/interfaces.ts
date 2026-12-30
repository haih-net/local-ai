import type { ReactNode } from 'react'
import type { AriaButtonProps } from 'react-aria'

/** Свойства кнопки приложения в доке. */
export interface DockButtonProps extends Omit<AriaButtonProps, 'children'> {
  /** Значок приложения. */
  icon: ReactNode
  /** Подпись приложения и её атрибут title. */
  label: string
  /** Подсвечивает активное окно приложения. */
  active?: boolean
  /** Показывает точку запущенного приложения. */
  running?: boolean
}
