import type {
  AgentConfigDocument,
  AgentConfigFieldSchema,
} from '../../api/contracts'
import type { AgentConfigFieldFormName } from '../../AgentConfigForm/interfaces'

/** Свойства поля формы настроек агента. */
export interface AgentConfigFieldProps {
  /** Имя поля в react-hook-form. */
  readonly name: AgentConfigFieldFormName
  readonly field: AgentConfigFieldSchema
  readonly disabled?: boolean
  /** Наследуемые или дефолтные значения для подсказок в пустых полях. */
  readonly defaults?: AgentConfigDocument
  /** Подпись для значений из defaults, например «По умолчанию» или «Наследуется». */
  readonly defaultsLabel?: string
  /** Разрешать добавление нового провайдера в редактируемый документ. */
  readonly allowProviderCreate?: boolean
}
