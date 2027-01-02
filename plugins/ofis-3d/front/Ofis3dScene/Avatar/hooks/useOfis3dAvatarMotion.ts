import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { Group } from 'three'

import { resolveOfis3dAvatarClip } from '../../../animation/clips'
import type { Ofis3dAvatarClip } from '../../../animation/interfaces'
import {
  createOfis3dAvatarMotion,
  stepOfis3dAvatarMotion,
} from '../../../motion/avatarMotion'
import type { Ofis3dAvatarMotion } from '../../../motion/interfaces'
import type { Ofis3dVec3 } from '../../../layout/interfaces'

/** Предел шага времени: после паузы вкладки аватар не телепортируется к цели. */
const MAX_FRAME_DELTA_SECONDS = 0.1

/** Параметры движения аватара к точке пола. */
export interface UseOfis3dAvatarMotionParams {
  /** Стартовая точка пола под ногами аватара. */
  readonly start: Ofis3dVec3
  /** Точка пола, куда идти; `null` — аватар стоит на месте. */
  readonly target: Ofis3dVec3 | null
  /** Скорость ходьбы в мировых единицах в секунду. */
  readonly speed: number
  /** Вызывается в момент прихода в цель. */
  readonly onArrive?: () => void
}

/** Результат движения: ссылка на группу аватара и текущий клип анимации. */
export interface UseOfis3dAvatarMotionResult {
  /** Группа аватара на полу: её позицию и поворот двигает хук. */
  readonly groupRef: RefObject<Group | null>
  /** Клип, который должен играть аватар: `idle` или `walk`. */
  readonly clip: Ofis3dAvatarClip
}

/**
 * Двигает группу аватара к точке пола по прямой и держит клип в актуальном
 * состоянии. Кадры запрашиваются только пока аватар идёт: в покое сцена
 * (`frameloop="demand"`) не перерисовывается.
 */
export const useOfis3dAvatarMotion = ({
  start,
  target,
  speed,
  onArrive,
}: UseOfis3dAvatarMotionParams): UseOfis3dAvatarMotionResult => {
  const groupRef = useRef<Group>(null)
  const motionRef = useRef<Ofis3dAvatarMotion>(
    createOfis3dAvatarMotion([start[0], start[2]]),
  )

  const targetRef = useRef<Ofis3dVec3 | null>(target)
  const onArriveRef = useRef(onArrive)
  const speedRef = useRef(speed)
  const invalidate = useThree((state) => state.invalidate)
  const [clip, setClip] = useState<Ofis3dAvatarClip>(
    resolveOfis3dAvatarClip({ moving: false }),
  )

  const startX = start[0]
  const startZ = start[2]

  onArriveRef.current = onArrive
  speedRef.current = speed

  useEffect(() => {
    const motion = createOfis3dAvatarMotion([startX, startZ])
    const group = groupRef.current

    motionRef.current = motion

    if (group) {
      group.position.set(startX, 0, startZ)
      group.rotation.y = motion.facing
    }
  }, [startX, startZ])

  useEffect(() => {
    targetRef.current = target

    if (!target) {
      return
    }

    setClip(resolveOfis3dAvatarClip({ moving: true }))
    invalidate()
  }, [target, invalidate])

  useFrame((_, delta) => {
    const group = groupRef.current
    const destination = targetRef.current

    if (!group || !destination) {
      return
    }

    const next = stepOfis3dAvatarMotion(
      motionRef.current,
      [destination[0], destination[2]],
      Math.min(delta, MAX_FRAME_DELTA_SECONDS),
      speedRef.current,
    )

    motionRef.current = next
    group.position.set(next.position[0], 0, next.position[1])
    group.rotation.y = next.facing

    if (next.moving) {
      invalidate()

      return
    }

    targetRef.current = null
    setClip(resolveOfis3dAvatarClip(next))
    onArriveRef.current?.()
  })

  return { groupRef, clip }
}
