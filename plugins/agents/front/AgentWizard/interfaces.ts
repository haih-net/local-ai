import type { AgentSummary } from '../api/contracts'

/** Режим пошагового мастера агента. */
export type AgentWizardMode = 'create' | 'edit'

/** Шаг мастера: параметры агента, конфигурация и подтверждение. */
export type AgentWizardStep = 'agent' | 'config' | 'confirm'

/** Расположение создаваемой конфигурации. */
export type AgentWizardScope = 'global' | 'local'

/** Свойства пошагового мастера агента. */
export interface AgentWizardProps {
  readonly mode: AgentWizardMode
  readonly agent?: AgentSummary
  readonly defaultName?: string
  readonly defaultConfigScope?: AgentWizardScope
  readonly title?: string
  readonly onSaved: (agent: AgentSummary) => void
  readonly onCancel: () => void
}
