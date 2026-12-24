import type { AgentConfiguration } from '../../api/contracts'

/** Свойства карточки выбора существующей конфигурации агента. */
export interface AgentWizardConfigCardProps {
  readonly configuration: AgentConfiguration
  readonly selected: boolean
  readonly onSelect: (configId: string) => void
}
