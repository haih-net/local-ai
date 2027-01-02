import type { Ofis3dVec3 } from '../../layout/interfaces'

/** Точка, вокруг которой вращается камера сцены, и стартовый зум под размер комнаты. */
export interface Ofis3dSceneControlsProps {
  readonly target: Ofis3dVec3
  /** Зум ортокамеры под размер комнаты; при изменении камера подстраивается. */
  readonly zoom?: number
}
