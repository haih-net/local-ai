import type { AgentSummary } from '../api/contracts'

/** Режим формы агента: создание или редактирование. */
export type AgentsAppFormMode = 'create' | 'edit'

/** Область расположения нового агента в интерфейсе. */
export type AgentsAppScope = 'global' | 'local'

/** Свойства списка агентов. */
export interface AgentsAppAgentListProps {
  readonly agents: readonly AgentSummary[]
  readonly activeAgentId?: string
  readonly onSelect: (agentId: string) => void
  readonly onOpen: (agentId: string) => void
  readonly onCreate: () => void
}

/** Свойства одной строки списка агентов. */
export interface AgentsAppAgentListItemProps {
  readonly agent: AgentSummary
  readonly active: boolean
  readonly onSelect: (agentId: string) => void
  readonly onOpen: (agentId: string) => void
}

/** Свойства панели выбранного агента. */
export interface AgentsAppAgentDetailsProps {
  readonly agent: AgentSummary
  readonly onOpen: (agentId: string) => void
  readonly onOpenConfig: (configId: string) => void
  readonly onEdit: (agentId: string) => void
  readonly onDelete: (agentId: string) => void
}

/** Свойства диалога подтверждения удаления агента. */
export interface AgentsAppConfirmDialogProps {
  readonly agent: AgentSummary
  readonly isDeleting: boolean
  readonly onConfirm: (agentId: string) => void
  readonly onCancel: () => void
}
