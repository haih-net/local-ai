/** Клипы аватара из GLB-модели 3D-мастера: покой, ходьба, сидит, жест. */
export type Ofis3dAvatarClip = 'idle' | 'walk' | 'sit' | 'gesture'

/** Как проигрывать клип: цикл или один раз с остановкой в конечной позе. */
export type Ofis3dAvatarClipPlayback = 'loop' | 'once'

/** Параметры расчёта скорости клипа ходьбы под скорость движения аватара. */
export interface Ofis3dAvatarWalkTimeScaleParams {
  /** Скорость движения аватара в мировых единицах в секунду. */
  readonly speed: number
  /** Рост аватара в мировых единицах: по нему вычисляется размер тайла. */
  readonly height: number
}
