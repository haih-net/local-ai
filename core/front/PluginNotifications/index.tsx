import type React from 'react'

import { CoreSnackbar } from '../CoreSnackbar'
import type { PluginNotificationsProps } from './interfaces'
import { PluginNotificationsStyled } from './index.styles'

/** Создаёт обработчик закрытия конкретного уведомления. */
const createDismissHandler =
  (notificationId: string, onDismiss: (id: string) => void): (() => void) =>
  () =>
    onDismiss(notificationId)

/** Показывает уведомления о сбоях модулей и правках исходников, не размонтируя интерфейс. */
export const PluginNotifications: React.FC<PluginNotificationsProps> = ({
  notifications,
  onDismiss,
}) => {
  if (notifications.length === 0) {
    return null
  }

  return (
    <PluginNotificationsStyled>
      {notifications.map((notification) => (
        <CoreSnackbar
          key={notification.id}
          onDismiss={createDismissHandler(notification.id, onDismiss)}
          {...(notification.action === undefined
            ? {}
            : {
                actionLabel: notification.action.label,
                onAction: notification.action.run,
              })}
        >
          {notification.message}
        </CoreSnackbar>
      ))}
    </PluginNotificationsStyled>
  )
}
