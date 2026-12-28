import type { ReactNode } from 'react'

/** Свойства управляемого флажка с подписью. */
export interface CheckboxProps {
  /** Видимая подпись флажка. */
  readonly children: ReactNode
  /** Текущее состояние: отмечен ли флажок. */
  readonly isSelected: boolean
  /** Вызывается, когда пользователь переключает флажок. */
  readonly onChange: (isSelected: boolean) => void
  readonly isDisabled?: boolean
  /** Идентификатор поля ввода для внешней подписи. */
  readonly id?: string
  /** Идентификатор элемента с пояснением к флажку. */
  readonly describedBy?: string
}
