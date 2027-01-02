import type { Ofis3dVec3 } from '../../layout/interfaces'

/** Параметры кольца на полу комнаты: цель движения или подсветка выбранного аватара. */
export interface Ofis3dSceneMarkerProps {
  /** Центр тайла, под ногами аватара: кольцо лежит на полу. */
  readonly position: Ofis3dVec3
  /** Размер тайла: по нему считается радиус кольца. */
  readonly tileSize?: number
  /** Имя группы в сцене: по нему кольцо находят тесты и отладка. */
  readonly name?: string
  /** Цвет кольца: оранжевый — цель движения, зелёный — выбранный аватар. */
  readonly color?: string
  /** Внутренний радиус кольца в долях тайла. */
  readonly innerRatio?: number
  /** Внешний радиус кольца в долях тайла. */
  readonly outerRatio?: number
}
