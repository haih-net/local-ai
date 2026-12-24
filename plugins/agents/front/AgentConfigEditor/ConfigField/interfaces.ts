import type {
  AgentConfigDocument,
  AgentConfigFieldSchema,
} from '../../api/contracts'

/** Свойства поля формы настроек агента. */
export interface AgentConfigFieldProps {
  readonly field: AgentConfigFieldSchema
  readonly document: AgentConfigDocument
  readonly onDocumentChange: (document: AgentConfigDocument) => void
  readonly disabled?: boolean
  /** Наследуемые или дефолтные значения для подсказок в пустых полях. */
  readonly defaults?: AgentConfigDocument
  /** Подпись для значений из defaults, например «По умолчанию» или «Наследуется». */
  readonly defaultsLabel?: string
  /** Разрешать добавление нового провайдера в редактируемый документ. */
  readonly allowProviderCreate?: boolean
}
