import type { ReactNode } from 'react'

import type { SnackbarVariant } from '@local-ai/ui-kit'

/** Параметры нового уведомления снекбара. */
export interface SnackbarMessageOptions {
  /** Визуальный вариант уведомления; по умолчанию `info`. */
  readonly variant?: SnackbarVariant
  /** Время до автоскрытия в миллисекундах; `0` — не скрывать. По умолчанию 4000. */
  readonly autoHideDuration?: number
}

/** Сообщение в очереди снекбара. */
export interface SnackbarMessage {
  readonly id: string
  readonly text: string
  readonly variant: SnackbarVariant
}

/** Значение контекста снекбара, доступное приложениям плагина. */
export interface SnackbarContextValue {
  /** Добавляет сообщение в очередь и показывает его поверх интерфейса. */
  readonly addMessage: (text: string, options?: SnackbarMessageOptions) => void
  /** Закрывает сообщение по идентификатору. */
  readonly dismissMessage: (messageId: string) => void
}

/** Свойства провайдера снекбара с очередью сообщений. */
export interface SnackbarProviderProps {
  readonly children: ReactNode
}

/** Свойства одного сообщения в очереди провайдера снекбара. */
export interface SnackbarProviderMessageProps {
  readonly message: SnackbarMessage
  readonly onDismiss: (messageId: string) => void
}
