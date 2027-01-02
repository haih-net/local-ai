import type { AgentDialogSummary } from '../api/contracts'

/** Свойства строки диалога или треда агента. */
export interface AgentDialogRowProps {
  /** Диалог агента: название, первое сообщение, даты и расход токенов. */
  readonly dialog: AgentDialogSummary
  /** Открывает диалог по нажатию на его текст. */
  readonly onOpen: (dialog: AgentDialogSummary) => void
  /** Имя агента, с которым идёт общение; если задано — показывается в метаданных строки. */
  readonly agentName?: string
  /** Показывает в метаданных строки дату создания диалога рядом с датой обновления. */
  readonly showCreatedAt?: boolean
  /** Показывает в метаданных строки расход токенов диалога. */
  readonly showTokens?: boolean
}
