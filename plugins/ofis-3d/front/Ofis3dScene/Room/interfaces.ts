import type { Ofis3dRoomLayout } from '../../layout/interfaces'

/** Параметры изометрической комнаты: сетка тайлов пола и две стены. */
export interface Ofis3dSceneRoomProps {
  /** Раскладка комнаты; по умолчанию комната 7×5 тайлов. */
  readonly layout?: Ofis3dRoomLayout
}
