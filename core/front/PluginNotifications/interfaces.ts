/** Сообщение о сбое плагина, которое ядро показывает поверх интерфейса. */
export interface PluginNotification {
  readonly id: string
  readonly message: string
}

/** Свойства стека уведомлений ядра. */
export interface PluginNotificationsProps {
  readonly notifications: readonly PluginNotification[]
  readonly onDismiss: (notificationId: string) => void
}
