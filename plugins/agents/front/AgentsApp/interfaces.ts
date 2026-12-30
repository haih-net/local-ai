import type {
  AgentConfigDocument,
  AgentDialogSummary,
  AgentSummary,
} from '../api/contracts'

/** Режим формы агента: создание или редактирование. */
export type AgentsAppFormMode = 'create' | 'edit'

/** Область расположения нового агента в интерфейсе. */
export type AgentsAppScope = 'global' | 'local'

/** Состояние загрузки списка диалогов выбранного агента. */
export type AgentsAppAgentDialogsState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | {
      readonly status: 'ready'
      readonly dialogs: readonly AgentDialogSummary[]
    }

/** Загрузка диалогов выбранного агента и повтор запроса. */
export interface AgentsAppAgentDialogsController {
  readonly state: AgentsAppAgentDialogsState
  readonly reload: () => void
}

/** Свойства списка агентов. */
export interface AgentsAppAgentListProps {
  readonly agents: readonly AgentSummary[]
  readonly activeAgentId?: string
  readonly onSelect: (agentId: string) => void
  readonly onCreate: () => void
}

/** Свойства одной строки списка агентов. */
export interface AgentsAppAgentListItemProps {
  readonly agent: AgentSummary
  readonly active: boolean
  readonly onSelect: (agentId: string) => void
}

/** Свойства панели выбранного агента. */
export interface AgentsAppAgentDetailsProps {
  readonly agent: AgentSummary
  readonly dialogsState: AgentsAppAgentDialogsState
  readonly onOpenDialog: (dialogId: string) => void
  readonly onNewDialog: () => void
  readonly onRetryDialogs: () => void
  readonly onOpenConfig: (configId: string) => void
  readonly onEdit: (agentId: string) => void
  readonly onDelete: (agentId: string) => void
  /** Сохраняет индивидуальные настройки агента; возвращает `true` при успехе. */
  readonly onChangeSettings: (
    agentId: string,
    settings: AgentConfigDocument,
  ) => Promise<boolean>
}

/** Свойства панели настроек выбранного агента. */
export interface AgentsAppAgentDetailsSettingsProps {
  readonly agent: AgentSummary
  readonly onOpenConfig: (configId: string) => void
  readonly onEdit: (agentId: string) => void
  readonly onDelete: (agentId: string) => void
  /** Сохраняет индивидуальные настройки агента; возвращает `true` при успехе. */
  readonly onChangeSettings: (
    agentId: string,
    settings: AgentConfigDocument,
  ) => Promise<boolean>
  /** Закрывает панель настроек и возвращает карточку к диалогам. */
  readonly onCloseSettings: () => void
}

/** Свойства одной строки списка диалогов агента. */
export interface AgentsAppAgentDetailsDialogsItemProps {
  readonly dialog: AgentDialogSummary
  readonly onOpen: (dialogId: string) => void
}

/** Свойства блока диалогов агента. */
export interface AgentsAppAgentDialogsProps {
  readonly dialogsState: AgentsAppAgentDialogsState
  readonly onOpenDialog: (dialogId: string) => void
  readonly onNewDialog: () => void
  readonly onRetry: () => void
}

/** Свойства диалога подтверждения удаления агента. */
export interface AgentsAppConfirmDialogProps {
  readonly agent: AgentSummary
  readonly isDeleting: boolean
  readonly onConfirm: (agentId: string) => void
  readonly onCancel: () => void
}
