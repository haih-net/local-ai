import type { AgentConfigDocument, AgentConfigSchema } from '../api/contracts'
import type {
  AgentConfigEditorMode,
  AgentConfigEditorValue,
} from '../AgentConfigEditor/interfaces'

/** Режим формы настроек: компактный показывает главное, полный — все поля. */
export type AgentConfigFormMode = 'compact' | 'full'

/** Значение одного поля формы настроек: строка ввода или трёхсостоятельный флажок. */
export type AgentConfigFormFieldValue = string | boolean | undefined

/** Имя поля настроек верхнего уровня или поля записи коллекции в react-hook-form. */
export type AgentConfigFieldFormName =
  `fields.${string}` | `collections.${string}.${number}.values.${string}`

/** Имя ключа записи коллекции-словаря в react-hook-form. */
export type AgentConfigCollectionKeyFormName =
  `collections.${string}.${number}.key`

/** Имя массива записей коллекции в react-hook-form. */
export type AgentConfigCollectionFormName = `collections.${string}`

/** Запись коллекции настроек в значениях формы. */
export interface AgentConfigFormCollectionEntry {
  /** Ключ таблицы коллекции-словаря; у массива остаётся пустым. */
  key: string
  /** Значения полей записи по ключу пути поля. */
  values: Record<string, AgentConfigFormFieldValue>
  /** Ключи записи, не описанные схемой; сохраняются при отправке как есть. */
  extra?: Record<string, unknown>
}

/** Значения формы настроек для react-hook-form. */
export interface AgentConfigFormValues {
  /** Режим редактирования: структурная форма или сырой TOML. */
  mode: AgentConfigEditorMode
  /** Текст сырого TOML. */
  rawText: string
  /** Значения полей верхнего уровня по ключу пути. */
  fields: Record<string, AgentConfigFormFieldValue>
  /** Записи коллекций по идентификатору коллекции. */
  collections: Record<string, AgentConfigFormCollectionEntry[]>
}

/** Свойства единой формы настроек агента в двух режимах. */
export interface AgentConfigFormProps {
  readonly schema: AgentConfigSchema
  /** Начальное значение формы: документ, режим и текст сырого TOML. */
  readonly value: AgentConfigEditorValue
  /** Тихо сообщает об изменениях без сохранения и ререндера родителя. */
  readonly onChange?: (value: AgentConfigEditorValue) => void
  /** Вызывается после успешной проверки формы кнопкой «Сохранить». */
  readonly onSubmit?: (value: AgentConfigEditorValue) => void
  /** Вызывается по кнопке «Отмена»; форму сбрасывает, если она осталась смонтированной. */
  readonly onCancel?: () => void
  /** Подпись кнопки сохранения; по умолчанию «Сохранить». */
  readonly submitLabel?: string
  /** Показывать кнопку сохранения внутри формы; по умолчанию да. */
  readonly showSubmitAction?: boolean
  /** Идентификатор формы для внешних кнопок `type="submit" form=...`. */
  readonly formId?: string
  /** Значения по умолчанию или наследуемые из конфигурации. */
  readonly defaults?: AgentConfigDocument
  /** Подпись для значений из defaults; по умолчанию «По умолчанию». */
  readonly defaultsLabel?: string
  readonly disabled?: boolean
  readonly allowProviderCreate?: boolean
  readonly issues?: readonly string[]
  /** Пути полей, которые показываются первыми и исключаются из остальной формы. */
  readonly leadingFieldPaths?: readonly (readonly string[])[]
  /** Текущий режим формы: компактный или полный. */
  readonly mode: AgentConfigFormMode
  /** Вызывается при переключении режима; без обработчика кнопка не показывается. */
  readonly onModeChange?: (mode: AgentConfigFormMode) => void
}
