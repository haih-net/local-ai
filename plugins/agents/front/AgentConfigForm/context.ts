import { createContext, useContext } from 'react'

import type { AgentConfigDocument } from '../api/contracts'
import type { AgentConfigEditorValue } from '../AgentConfigEditor/interfaces'

/** Доступ формы к своему значению и базовому документу для переключения режимов. */
export interface AgentConfigFormContextValue {
  /** Возвращает текущее значение формы с сохранением ключей базового документа. */
  readonly readValue: () => AgentConfigEditorValue
  /** Заменяет значение формы и базовый документ, например при разборе TOML. */
  readonly replaceValue: (value: AgentConfigEditorValue) => void
  /** Возвращает исходный документ с ключами, которых нет в схеме. */
  readonly readBaseDocument: () => AgentConfigDocument
}

/** Контекст формы настроек для переключателя «форма / сырой TOML». */
export const AgentConfigFormContext = createContext<
  AgentConfigFormContextValue | undefined
>(undefined)

/** Возвращает контекст формы настроек, если редактор находится внутри формы. */
export function useAgentConfigFormContext():
  AgentConfigFormContextValue | undefined {
  return useContext(AgentConfigFormContext)
}
