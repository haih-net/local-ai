import type { ReactNode } from 'react'

/** Свойства уведомления ядра с сообщением, действием и кнопкой закрытия. */
export interface CoreSnackbarProps {
  readonly children: ReactNode
  readonly actionLabel?: string
  readonly dismissLabel?: string
  readonly onAction?: () => void
  readonly onDismiss?: () => void
}
