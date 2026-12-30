import type { AgentConfigCollectionSchema } from '../../api/contracts'

/** Свойства коллекции записей настроек агента. */
export interface AgentConfigCollectionProps {
  readonly collection: AgentConfigCollectionSchema
  readonly disabled?: boolean
}
