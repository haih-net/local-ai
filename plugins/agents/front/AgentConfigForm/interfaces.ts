import type { AgentConfigDocument, AgentConfigSchema } from '../api/contracts'
import type { AgentConfigEditorValue } from '../AgentConfigEditor/interfaces'

/** Режим формы настроек: компактный показывает главное, полный — все поля. */
export type AgentConfigFormMode = 'compact' | 'full'

/** Свойства единой формы настроек агента в двух режимах. */
export interface AgentConfigFormProps {
  readonly schema: AgentConfigSchema
  readonly value: AgentConfigEditorValue
  readonly onChange: (value: AgentConfigEditorValue) => void
  /** Значения по умолчанию или наследуемые из конфигурации. */
  readonly defaults?: AgentConfigDocument
  /** Подпись для значений из defaults; по умолчанию «По умолчанию». */
  readonly defaultsLabel?: string
  readonly disabled?: boolean
  readonly allowProviderCreate?: boolean
  readonly issues?: readonly string[]
  /** Текущий режим формы: компактный или полный. */
  readonly mode: AgentConfigFormMode
  /** Вызывается при переключении режима; без обработчика кнопка не показывается. */
  readonly onModeChange?: (mode: AgentConfigFormMode) => void
}
