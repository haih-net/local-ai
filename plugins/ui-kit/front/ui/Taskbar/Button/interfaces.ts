import type { ReactNode } from 'react'
import type { AriaButtonProps } from 'react-aria'

/** Свойства кнопки приложения или меню «Пуск» на панели задач. */
export interface TaskbarButtonProps extends Omit<AriaButtonProps, 'children'> {
  active?: boolean
  buttonId?: string
  emphasis?: 'default' | 'start'
  icon: ReactNode
  label: string
  minimized?: boolean
}
