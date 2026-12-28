import type { ReactNode } from 'react'

/** Сторона размещения панели относительно кнопки-триггера. */
export type PopoverPlacement = 'bottom-start' | 'bottom-end'

/** Свойства всплывающей панели с кнопкой-триггером. */
export interface PopoverProps {
  /** Подпись кнопки-триггера и панели для экранных дикторов. */
  readonly label: string
  /** Содержимое кнопки-триггера: иконка или короткий текст. */
  readonly trigger: ReactNode
  /** Содержимое раскрытой панели. */
  readonly children: ReactNode
  readonly placement?: PopoverPlacement
  readonly isDisabled?: boolean
  /** Управляемое состояние панели; без него компонент управляет им сам. */
  readonly isOpen?: boolean
  readonly onOpenChange?: (isOpen: boolean) => void
}
