/** Вид показа тела запроса к модели. */
export type ModelRequestsAppRequestViewMode = 'readable' | 'raw'

/** Свойства компонента просмотра тела запроса к модели. */
export interface ModelRequestsAppRequestViewProps {
  /** Сырое тело запроса к модели. */
  readonly body: string
  /** Вид, который открывается первым; по умолчанию — читабельный Markdown. */
  readonly defaultMode?: ModelRequestsAppRequestViewMode
}
