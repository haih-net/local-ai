import type { ReactNode } from 'react'

/** Визуальный вариант снекбара. */
export type SnackbarVariant = 'success' | 'error' | 'info' | 'warning'

/** Свойства компонента Snackbar. */
export interface SnackbarProps {
  /** Текст или содержимое уведомления. */
  readonly message: ReactNode
  /** Визуальный вариант и роль уведомления; по умолчанию `info`. */
  readonly variant?: SnackbarVariant
  /** Доступное описание кнопки закрытия; по умолчанию «Закрыть уведомление». */
  readonly dismissLabel?: string
  /** Вызывается по кнопке закрытия; без обработчика кнопка не показывается. */
  readonly onDismiss?: () => void
}
