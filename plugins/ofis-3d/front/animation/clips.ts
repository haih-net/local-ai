import type {
  Ofis3dAvatarClip,
  Ofis3dAvatarClipPlayback,
  Ofis3dAvatarWalkTimeScaleParams,
} from './interfaces'

/** Полный набор клипов аватара: контракт с GLB-моделью 3D-мастера. */
export const OFIS3D_AVATAR_CLIPS: readonly Ofis3dAvatarClip[] = [
  'idle',
  'walk',
  'sit',
  'gesture',
]

/** Рост модели аватара в тайлах: в GLB одна единица равна одному тайлу. */
export const OFIS3D_AVATAR_MODEL_HEIGHT_TILES = 1.35

/** Сколько тайлов в секунду проходят ноги в клипе `walk` при `timeScale = 1`. */
export const OFIS3D_AVATAR_WALK_CLIP_SPEED_TILES_PER_SECOND = 0.86

/** Время кроссфейда между клипами: контракт 3D-мастера — 0.15–0.2 с. */
export const OFIS3D_AVATAR_CLIP_FADE_SECONDS = 0.15

/** Выбирает клип по движению: в пути — ходьба, на месте — покой. */
export const resolveOfis3dAvatarClip = (motion: {
  readonly moving: boolean
}): Ofis3dAvatarClip => (motion.moving ? 'walk' : 'idle')

/**
 * Решает, крутить клип по кругу или отыграть один раз. Ходьба и посадка
 * циклические; покой и жест отыгрываются один раз и замирают в конечной позе:
 * сцена перерисовывается по требованию и не жжёт кадры на вечном цикле.
 */
export const resolveOfis3dAvatarClipPlayback = (
  clip: Ofis3dAvatarClip,
): Ofis3dAvatarClipPlayback =>
  clip === 'walk' || clip === 'sit' ? 'loop' : 'once'

/**
 * Считает `timeScale` клипа ходьбы, чтобы ноги не скользили по полу: клип
 * при `timeScale = 1` идёт 0.86 тайла/с, а аватар идёт 1.5 тайла/с — клип
 * ускоряется в 1.5 / 0.86 ≈ 1.74 раза. Клип и сцена в одних единицах,
 * поэтому тайл восстанавливается из роста модели: `height / 1.35`.
 */
export const resolveOfis3dAvatarWalkTimeScale = ({
  speed,
  height,
}: Ofis3dAvatarWalkTimeScaleParams): number => {
  const tileSize = height / OFIS3D_AVATAR_MODEL_HEIGHT_TILES
  const clipSpeed = OFIS3D_AVATAR_WALK_CLIP_SPEED_TILES_PER_SECOND * tileSize

  if (clipSpeed <= 0 || speed <= 0) {
    return 1
  }

  return speed / clipSpeed
}
