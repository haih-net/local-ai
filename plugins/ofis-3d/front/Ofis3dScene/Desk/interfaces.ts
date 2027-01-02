import type { Ofis3dVec3 } from '../../layout/interfaces'

/** Параметры рабочего стола агента: где стоит и сколько занимает. */
export interface Ofis3dSceneDeskProps {
  /** Центр тайла под столом на уровне пола. */
  readonly position: Ofis3dVec3
  /** Размер стола: ширина, высота, глубина в мировых единицах. */
  readonly size: Ofis3dVec3
}
