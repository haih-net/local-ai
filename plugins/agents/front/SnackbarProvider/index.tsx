import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { createClientId } from '../api/clientId'
import type {
  SnackbarContextValue,
  SnackbarMessage,
  SnackbarMessageOptions,
  SnackbarProviderProps,
} from './interfaces'
import { SnackbarProviderMessage } from './Message'
import { SnackbarContext } from './context'
import { SnackbarProviderStyled } from './index.styles'

/** Время показа уведомления по умолчанию в миллисекундах. */
const DEFAULT_AUTO_HIDE_DURATION = 4000

/** Держит очередь уведомлений и показывает их поверх интерфейса приложений. */
export const SnackbarProvider: React.FC<SnackbarProviderProps> = ({
  children,
}) => {
  const [messages, setMessages] = useState<readonly SnackbarMessage[]>([])
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  /** Закрывает сообщение и снимает его таймер автоскрытия. */
  const dismissMessage = useCallback((messageId: string): void => {
    const timer = timersRef.current.get(messageId)
    if (timer !== undefined) {
      clearTimeout(timer)
      timersRef.current.delete(messageId)
    }
    setMessages((current) =>
      current.filter((message) => message.id !== messageId),
    )
  }, [])

  /** Добавляет сообщение в очередь и запускает таймер автоскрытия. */
  const addMessage = useCallback(
    (text: string, options?: SnackbarMessageOptions): void => {
      const messageId = createClientId()
      const variant = options?.variant ?? 'info'
      const duration = options?.autoHideDuration ?? DEFAULT_AUTO_HIDE_DURATION

      setMessages((current) => [...current, { id: messageId, text, variant }])

      if (duration > 0) {
        timersRef.current.set(
          messageId,
          setTimeout(() => dismissMessage(messageId), duration),
        )
      }
    },
    [dismissMessage],
  )

  useEffect(() => {
    const timers = timersRef.current

    return () => {
      timers.forEach((timer) => clearTimeout(timer))
      timers.clear()
    }
  }, [])

  const value = useMemo<SnackbarContextValue>(
    () => ({ addMessage, dismissMessage }),
    [addMessage, dismissMessage],
  )

  return (
    <SnackbarContext.Provider value={value}>
      {children}
      {messages.length === 0 ? null : (
        <SnackbarProviderStyled aria-label="Уведомления" role="group">
          {messages.map((message) => (
            <SnackbarProviderMessage
              key={message.id}
              message={message}
              onDismiss={dismissMessage}
            />
          ))}
        </SnackbarProviderStyled>
      )}
    </SnackbarContext.Provider>
  )
}
