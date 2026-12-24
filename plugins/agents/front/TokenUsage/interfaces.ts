import type { AgentContextView, AgentTokenUsageView } from '../usage'

/** Содержимое блока расхода токенов: контекст диалога или расход хода. */
export type TokenUsageContent =
  | { readonly kind: 'context'; readonly context: AgentContextView }
  | { readonly kind: 'turn'; readonly usage: AgentTokenUsageView }

/** Свойства компактного блока расхода токенов с подробностями в тултипе. */
export interface TokenUsageProps {
  /** Что показать; без данных компонент не рисует блок. */
  readonly content?: TokenUsageContent
  /** Подпись блока и тултипа; по умолчанию выбирается по виду содержимого. */
  readonly label?: string
}
