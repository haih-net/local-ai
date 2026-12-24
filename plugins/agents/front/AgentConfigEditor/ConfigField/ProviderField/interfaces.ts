import type { AgentConfigFieldProps } from '../interfaces'

/** Свойства поля выбора и добавления провайдера. */
export interface AgentConfigEditorConfigFieldProviderProps extends AgentConfigFieldProps {
  readonly inputId: string
  readonly descriptionId: string
}
