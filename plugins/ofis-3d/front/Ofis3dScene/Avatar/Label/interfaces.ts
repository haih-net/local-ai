/** Параметры подписи имени над аватаром. */
export interface Ofis3dSceneAvatarLabelProps {
  /** Имя агента, которое рисуется на подписи. */
  readonly name: string
  /** Рост аватара: подпись поднимается над головой. */
  readonly height: number
  /** Размер тайла: по нему считается ширина подписи в мировых единицах. */
  readonly tileSize?: number
  /** Выбран ли аватар: подпись выделяется цветом фона. */
  readonly selected?: boolean
}

/** Параметры отрисовки текстуры подписи на canvas. */
export interface Ofis3dNameLabelTextureParams {
  /** Имя агента, которое пишется на подписи. */
  readonly name: string
  /** Выбран ли аватар: фон подписи становится акцентным. */
  readonly selected?: boolean
}
