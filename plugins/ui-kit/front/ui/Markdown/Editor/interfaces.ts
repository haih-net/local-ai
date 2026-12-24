/** Свойства редактора Markdown. */
export interface MarkdownEditorProps {
  /** Текущее значение в формате Markdown; пустое значение открывает пустой документ. */
  value?: string | null
  /** Вызывается при каждом изменении содержимого редактора. */
  onChange: (value: string) => void
}
