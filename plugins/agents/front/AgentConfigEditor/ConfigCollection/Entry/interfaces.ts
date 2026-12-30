import type { AgentConfigCollectionSchema } from '../../../api/contracts'

/** Свойства одной записи коллекции настроек. */
export interface AgentConfigCollectionEntryProps {
  readonly collection: AgentConfigCollectionSchema
  readonly index: number
  readonly disabled?: boolean
  readonly onRemove: (index: number) => void
}
