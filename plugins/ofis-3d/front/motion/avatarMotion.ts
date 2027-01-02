import type { Ofis3dAvatarMotion, Ofis3dFloorPoint } from './interfaces'

/** Скорость ходьбы аватара: полтора тайла в секунду. */
export const OFIS3D_AVATAR_SPEED_TILES_PER_SECOND = 1.5

/** Начальное состояние аватара: стоит в точке и смотрит в заданную сторону. */
export const createOfis3dAvatarMotion = (
  position: Ofis3dFloorPoint,
  facing = 0,
): Ofis3dAvatarMotion => ({
  position,
  facing,
  moving: false,
})

/**
 * Продвигает аватар к цели за шаг времени: идёт по прямой с заданной
 * скоростью, поворачивается лицом к направлению движения (модель смотрит
 * вдоль +Z, поэтому поворот равен `atan2(dx, dz)`) и встаёт точно в цель.
 */
export const stepOfis3dAvatarMotion = (
  motion: Ofis3dAvatarMotion,
  target: Ofis3dFloorPoint,
  deltaSeconds: number,
  speed: number,
): Ofis3dAvatarMotion => {
  const [x, z] = motion.position
  const dx = target[0] - x
  const dz = target[1] - z
  const distance = Math.hypot(dx, dz)

  if (distance === 0) {
    return {
      position: [target[0], target[1]],
      facing: motion.facing,
      moving: false,
    }
  }

  const facing = Math.atan2(dx, dz)
  const travel = Math.max(0, deltaSeconds) * Math.max(0, speed)

  if (distance <= travel) {
    return { position: [target[0], target[1]], facing, moving: false }
  }

  const ratio = travel / distance

  return {
    position: [x + dx * ratio, z + dz * ratio],
    facing,
    moving: true,
  }
}
