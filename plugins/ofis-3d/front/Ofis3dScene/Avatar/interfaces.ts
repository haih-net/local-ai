import type { Ofis3dVec3 } from '../../layout/interfaces'

/** Параметры аватара агента на полу комнаты: GLB-модель, подпись, выбор и движение. */
export interface Ofis3dSceneAvatarProps {
  /** Идентификатор агента: по нему клик в сцене узнаёт, кого выбрали. */
  readonly agentId: string
  /** Имя агента для подписи над головой; без имени подпись не рисуется. */
  readonly name?: string
  /** Адрес GLB-модели аватара со скелетом и клипами `idle`/`walk`/`sit`/`gesture`. */
  readonly avatarUrl: string
  /** Стартовая точка пола под ногами аватара: центр тайла на уровне пола. */
  readonly position: Ofis3dVec3
  /** Рост модели в мировых единицах; в GLB модель ростом 1.35 тайла. */
  readonly height: number
  /** Размер тайла: по нему считаются кольцо подсветки и подпись имени. */
  readonly tileSize?: number
  /** Выбран ли аватар: под ногами кольцо подсветки, подпись выделена. */
  readonly selected?: boolean
  /** Точка пола, куда идёт аватар; `null` — стоит на месте. */
  readonly target?: Ofis3dVec3 | null
  /** Скорость ходьбы в мировых единицах в секунду; по умолчанию 1.5 тайла/с. */
  readonly speed?: number
  /** Вызывается, когда аватар дошёл до цели. */
  readonly onArrive?: () => void
}
