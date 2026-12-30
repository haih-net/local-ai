import type { ReactNode } from 'react'
import type { AriaButtonProps } from 'react-aria'

/** Визуальный вариант кнопки. */
export type ButtonVariant = 'default' | 'primary' | 'ghost' | 'danger'

/** Доступный размер кнопки. */
export type ButtonSize = 'small' | 'medium' | 'large'

/** Свойства компонента Button. */
export interface ButtonProps extends Omit<AriaButtonProps, 'children'> {
  children?: ReactNode
  icon?: ReactNode
  /** Делает кнопку круглой икон-кнопкой без подписи; подпись задаётся через `aria-label`. */
  isRound?: boolean
  size?: ButtonSize
  variant?: ButtonVariant
}
