import type { AnimationClip, Object3D } from 'three'

import type { Ofis3dAvatarClip } from '../../../animation/interfaces'

/** Параметры GLB-модели аватара: адрес модели, рост и проигрываемый клип. */
export interface Ofis3dSceneAvatarModelProps {
  /** Адрес GLB-модели аватара со скелетом и клипами `idle`/`walk`/`sit`/`gesture`. */
  readonly modelUrl: string
  /** Рост модели в мировых единицах: модель в GLB ростом 1.35 тайла. */
  readonly height: number
  /** Клип, который проигрывает модель. */
  readonly clip: Ofis3dAvatarClip
  /** Скорость клипа ходьбы: подгоняет шаг ног под скорость движения. */
  readonly walkTimeScale?: number
}

/** Параметры хука анимации: сцена из GLB, её клипы и выбранный клип. */
export interface Ofis3dAvatarAnimationParams {
  /** Корневой объект модели: на него навешивается `AnimationMixer`. */
  readonly root: Object3D
  /** Клипы из GLB: по имени выбирается нужный. */
  readonly clips: readonly AnimationClip[]
  /** Клип, который должен играть в данный момент. */
  readonly clip: Ofis3dAvatarClip
  /** Скорость клипа ходьбы: подгоняет шаг ног под скорость движения. */
  readonly walkTimeScale?: number
}
