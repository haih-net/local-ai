import type { ReactNode } from 'react'
import type { AriaButtonProps } from 'react-aria'

/** Свойства кнопки верхней системной панели. */
export interface TopPanelButtonProps extends Omit<AriaButtonProps, 'children'> {
  /** Значок кнопки. */
  icon: ReactNode
  /** Доступное имя и атрибут title кнопки без видимой подписи. */
  label: string
  /** Подсвечивает кнопку, когда связанное меню открыто. */
  active?: boolean
  /** Идентификатор кнопки для связи с меню через aria-controls. */
  buttonId?: string
}
