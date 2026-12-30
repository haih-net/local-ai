import type { AgentConfigDocument } from '../api/contracts'

/** Свойства простой формы «Контекст и инструменты». */
export interface AgentQuickSettingsProps {
  /** Идентификатор конфигурации агента, из которой наследуются значения. */
  readonly configId?: string
  /** Папка конфигурации, если агент ещё не создан и значения берутся из черновика. */
  readonly folder?: string
  /** Начальные индивидуальные настройки агента. */
  readonly settings?: AgentConfigDocument
  /** Тихо сообщает об изменениях документа без сохранения. */
  readonly onChange?: (settings: AgentConfigDocument) => void
  /** Вызывается после проверки формы кнопкой «Сохранить». */
  readonly onSubmit?: (settings: AgentConfigDocument) => void
  /** Вызывается по кнопке «Отмена» рядом с сохранением. */
  readonly onCancel?: () => void
  /** Подпись кнопки сохранения; без onSubmit кнопка не показывается. */
  readonly submitLabel?: string
  readonly disabled?: boolean
  /** Разрешить раскрыть форму до полной и вернуть компактный вид. */
  readonly isModeSwitchable?: boolean
}
