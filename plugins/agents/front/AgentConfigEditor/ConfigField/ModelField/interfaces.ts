import type {
  AgentConfigDocument,
  AgentConfigFieldSchema,
} from '../../../api/contracts'

/** Свойства поля выбора модели из каталога провайдера. */
export interface AgentConfigEditorConfigFieldModelProps {
  readonly field: AgentConfigFieldSchema
  readonly inputId: string
  readonly descriptionId: string
  readonly value?: string
  readonly onChange: (value: string | undefined) => void
  readonly disabled?: boolean
  readonly defaults?: AgentConfigDocument
  readonly defaultsLabel?: string
}
