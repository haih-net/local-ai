/** Свойства флажка «Отладка запросов» в окне диалога. */
export interface MainAgentAppChatDebugRequestsProps {
  /** Текущее состояние флажка; состояние живёт только в окне диалога. */
  readonly enabled: boolean
  /** Переключает флаг отладки запросов. */
  readonly onToggle: (enabled: boolean) => void
}
