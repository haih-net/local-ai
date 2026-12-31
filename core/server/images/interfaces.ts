/** Размеры, в которые сервер умеет уменьшать сохранённые картинки. */
export type StoredImageSize = 'thumb' | 'small' | 'middle' | 'big' | 'origin'

/** Настройки раздачи сохранённых картинок из `storage/images/generated`. */
export interface ImagesMiddlewareOptions {
  /** Корень проекта, относительно которого ищется `storage`. */
  readonly rootDirectory: string
}

/** Подготовленная картинка и её тип содержимого для ответа клиенту. */
export interface StoredImageResult {
  readonly data: Buffer
  readonly contentType: string
}
