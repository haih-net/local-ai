import type { ReactNode } from 'react'

import type { AgentConfigSchema } from '../../api/contracts'
import type { AgentConfigEditorValue } from '../../AgentConfigEditor/interfaces'

/** Свойства формы редактора конфигурации в окне «Конфигурации». */
export interface ConfigsAppEditorProps {
  readonly schema: AgentConfigSchema
  /** Начальное значение редактора; при изменении форма сбрасывается. */
  readonly value: AgentConfigEditorValue
  readonly issues?: readonly string[]
  readonly disabled?: boolean
  /** Вызывается после успешной проверки формы внешней кнопкой сохранения. */
  readonly onSubmit: (value: AgentConfigEditorValue) => void
  /** Ошибка сохранения и кнопки действий внутри формы. */
  readonly children?: ReactNode
}
