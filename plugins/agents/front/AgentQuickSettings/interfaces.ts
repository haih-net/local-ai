import type { AgentConfigDocument } from '../api/contracts'

/** Свойства простой формы «Контекст и инструменты». */
export interface AgentQuickSettingsProps {
  /** Идентификатор конфигурации агента, из которой наследуются значения. */
  readonly configId?: string
  /** Папка конфигурации, если агент ещё не создан и значения берутся из черновика. */
  readonly folder?: string
  /** Редактируемый документ: индивидуальные настройки агента. */
  readonly settings?: AgentConfigDocument
  /** Вызывается с новым документом явно выбранных значений. */
  readonly onChange: (settings: AgentConfigDocument) => void
  readonly disabled?: boolean
  /** Разрешить раскрыть форму до полной и вернуть компактный вид. */
  readonly isModeSwitchable?: boolean
}
