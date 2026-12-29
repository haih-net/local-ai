import type { AgentConfigDocument } from '../api/contracts'

/** Свойства простой формы «Контекст и инструменты». */
export interface AgentQuickSettingsProps {
  /** Идентификатор конфигурации агента, из которой наследуются значения. */
  readonly configId?: string
  /** Папка конфигурации, если агент ещё не создан и значения берутся из черновика. */
  readonly folder?: string
  /** Готовые базовые значения вместо загрузки конфигурации: например черновик мастера. */
  readonly defaults?: AgentConfigDocument
  /** Редактируемый документ: индивидуальные настройки агента или сама конфигурация. */
  readonly settings?: AgentConfigDocument
  /** Вызывается с новым документом явно выбранных значений. */
  readonly onChange: (settings: AgentConfigDocument) => void
  readonly disabled?: boolean
}
