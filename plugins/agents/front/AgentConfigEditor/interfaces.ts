import type { AgentConfigDocument, AgentConfigSchema } from '../api/contracts'

/** Режим редактирования конфигурации: простая форма или сырой TOML. */
export type AgentConfigEditorMode = 'form' | 'raw'

/** Общее значение редактора конфигурации агента. */
export interface AgentConfigEditorValue {
  readonly mode: AgentConfigEditorMode
  readonly config: AgentConfigDocument
  readonly configText: string
}

/** Свойства редактора настроек агента. */
export interface AgentConfigEditorProps {
  readonly schema: AgentConfigSchema
  readonly issues?: readonly string[]
  readonly disabled?: boolean
  /** Значения по умолчанию или наследуемые из конфигурации. */
  readonly defaults?: AgentConfigDocument
  /** Подпись для значений из defaults; по умолчанию «По умолчанию». */
  readonly defaultsLabel?: string
  /** Группы, которые показывать сразу, без «Расширенных настроек». */
  readonly basicGroupIds?: readonly string[]
  /** Показать все группы и коллекции сразу, без переключателя «Расширенные настройки». */
  readonly isFullForm?: boolean
  /** Разрешать добавление нового провайдера в документ. */
  readonly allowProviderCreate?: boolean
  /** Пути полей, которые уже показаны выше формы и здесь не повторяются. */
  readonly excludedFieldPaths?: readonly (readonly string[])[]
}
