import type { AgentSummary } from '../api/contracts'

/** Режим виджета агента: создание или редактирование. */
export type AgentFormMode = 'create' | 'edit'

/** Расположение создаваемой конфигурации. */
export type AgentFormScope = 'global' | 'local'

/**
 * Свойства виджета агента: имя, личные инструкции, конфигурация и главные
 * настройки в одной форме без шагов.
 */
export interface AgentFormProps {
  readonly mode: AgentFormMode
  readonly agent?: AgentSummary
  readonly defaultName?: string
  readonly defaultConfigScope?: AgentFormScope
  readonly title?: string
  readonly onSaved: (agent: AgentSummary) => void
  readonly onCancel: () => void
}
