import type React from 'react'
import { useCallback } from 'react'

import { Snackbar } from '@local-ai/ui-kit'

import type { SnackbarProviderMessageProps } from '../interfaces'

/** Показывает одно сообщение очереди и передаёт его закрытие провайдеру. */
export const SnackbarProviderMessage: React.FC<
  SnackbarProviderMessageProps
> = ({ message, onDismiss }) => {
  /** Закрывает сообщение по его идентификатору. */
  const handleDismiss = useCallback((): void => {
    onDismiss(message.id)
  }, [message.id, onDismiss])

  return (
    <Snackbar
      message={message.text}
      onDismiss={handleDismiss}
      variant={message.variant}
    />
  )
}
