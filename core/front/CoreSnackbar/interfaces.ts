import type { ReactNode } from 'react'

/** Свойства уведомления ядра с сообщением и необязательной кнопкой закрытия. */
export interface CoreSnackbarProps {
  readonly children: ReactNode
  readonly dismissLabel?: string
  readonly onDismiss?: () => void
}
