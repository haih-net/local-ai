import type {
  AgentConfigCollectionSchema,
  AgentConfigDocument,
} from '../../api/contracts'

/** Свойства коллекции записей настроек агента. */
export interface AgentConfigCollectionProps {
  readonly collection: AgentConfigCollectionSchema
  readonly document: AgentConfigDocument
  readonly onDocumentChange: (document: AgentConfigDocument) => void
  readonly disabled?: boolean
}
