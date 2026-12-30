/** Действие, которое уведомление ядра предлагает пользователю. */
export interface PluginNotificationAction {
  readonly label: string
  readonly run: () => void
}

/** Сообщение о сбое плагина, которое ядро показывает поверх интерфейса. */
export interface PluginNotification {
  readonly id: string
  readonly message: string
  readonly action?: PluginNotificationAction
}

/** Свойства стека уведомлений ядра. */
export interface PluginNotificationsProps {
  readonly notifications: readonly PluginNotification[]
  readonly onDismiss: (notificationId: string) => void
}
