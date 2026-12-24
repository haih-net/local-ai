import type { AgentConfigFieldProps } from '../interfaces'

/** Свойства поля выбора модели из каталога провайдера. */
export interface AgentConfigEditorConfigFieldModelProps extends AgentConfigFieldProps {
  readonly inputId: string
  readonly descriptionId: string
}
