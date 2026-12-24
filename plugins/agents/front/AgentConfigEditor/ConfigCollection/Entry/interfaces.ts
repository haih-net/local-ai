import type {
  AgentConfigCollectionSchema,
  AgentConfigDocument,
} from '../../../api/contracts'

/** Свойства одной записи коллекции настроек. */
export interface AgentConfigCollectionEntryProps {
  readonly collection: AgentConfigCollectionSchema
  readonly entry: AgentConfigDocument
  readonly entryKey: string
  readonly mapKey?: string
  readonly usedKeys: readonly string[]
  readonly disabled?: boolean
  readonly onEntryChange: (
    entryKey: string,
    nextEntry: AgentConfigDocument,
  ) => void
  readonly onEntryRename: (oldKey: string, newKey: string) => void
  readonly onEntryRemove: (entryKey: string) => void
}
