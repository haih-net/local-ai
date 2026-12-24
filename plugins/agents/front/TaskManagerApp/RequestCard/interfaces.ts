import type { AgentRequestResponsePayload } from '../../api/contracts'
import type { ActivityItem, ActivityRequest } from '../../activity/interfaces'

/** Свойства карточки одного запроса в таск-менеджере. */
export interface TaskManagerRequestCardProps {
  readonly request: ActivityRequest
  readonly connectionLost: boolean
  /** Имя агента из справочника, если оно известно. */
  readonly agentName?: string
}

/** Состояние и действия над одним запросом таск-менеджера. */
export interface RequestActionsController {
  readonly pending: boolean
  readonly error?: string
  readonly cancel: () => void
  readonly continueTask: (prompt: string) => void
  readonly sendMessage: (prompt: string) => void
  readonly respond: (
    requestId: string,
    response: AgentRequestResponsePayload,
  ) => void
}

/** Свойства блока запроса подтверждения или ввода инструмента. */
export interface TaskManagerRequestCardInteractionProps {
  readonly interaction: ActivityItem
  readonly pending: boolean
  readonly onRespond: (
    requestId: string,
    response: AgentRequestResponsePayload,
  ) => void
}

/** Свойства блока действий карточки запроса. */
export interface TaskManagerRequestCardActionsProps {
  readonly request: ActivityRequest
  readonly pending: boolean
  readonly onCancel: () => void
  readonly onContinue: (prompt: string) => void
  readonly onSendMessage: (prompt: string) => void
}
