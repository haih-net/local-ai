import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AnimationMixer, LoopOnce, LoopRepeat } from 'three'
import type { AnimationAction } from 'three'

import {
  OFIS3D_AVATAR_CLIP_FADE_SECONDS,
  resolveOfis3dAvatarClipPlayback,
} from '../../../../animation/clips'
import type { Ofis3dAvatarAnimationParams } from '../interfaces'

/** Настраивает действие под клип: цикл, замирание в конце, скорость. */
const configureAction = (
  action: AnimationAction,
  playback: 'loop' | 'once',
  timeScale: number,
): void => {
  action.reset()
  action.enabled = true
  action.clampWhenFinished = playback === 'once'
  action.setLoop(
    playback === 'loop' ? LoopRepeat : LoopOnce,
    playback === 'loop' ? Infinity : 1,
  )
  action.setEffectiveTimeScale(timeScale)
}

/**
 * Проигрывает клипы GLB-модели через `AnimationMixer` и держит сцену
 * (`frameloop="demand"`) на кадрах только пока клип играет. Смена клипа —
 * кроссфейдом 0.15 с; покой и жест отыгрываются один раз и замирают, поэтому
 * в покое кадры не запрашиваются. Погашенные кроссфейдом действия three
 * отключает сам.
 */
export const useOfis3dAvatarAnimation = ({
  root,
  clips,
  clip,
  walkTimeScale = 1,
}: Ofis3dAvatarAnimationParams): void => {
  const invalidate = useThree((state) => state.invalidate)
  const mixer = useMemo(() => new AnimationMixer(root), [root])
  const actions = useMemo(() => {
    const byName = new Map<string, AnimationAction>()

    for (const animationClip of clips) {
      byName.set(animationClip.name, mixer.clipAction(animationClip))
    }

    return byName
  }, [mixer, clips])

  const activeRef = useRef<AnimationAction | null>(null)
  const walkTimeScaleRef = useRef(walkTimeScale)

  walkTimeScaleRef.current = walkTimeScale

  useEffect(
    () => () => {
      mixer.stopAllAction()
      activeRef.current = null
    },
    [mixer],
  )

  useEffect(() => {
    const next = actions.get(clip)

    if (!next) {
      return
    }

    const previous = activeRef.current
    const playback = resolveOfis3dAvatarClipPlayback(clip)

    configureAction(
      next,
      playback,
      clip === 'walk' ? walkTimeScaleRef.current : 1,
    )
    next.play()

    if (previous && previous !== next) {
      next.crossFadeFrom(previous, OFIS3D_AVATAR_CLIP_FADE_SECONDS, false)
    } else {
      next.setEffectiveWeight(1)
    }

    activeRef.current = next
    invalidate()
  }, [actions, clip, invalidate])

  useEffect(() => {
    const active = activeRef.current

    if (clip !== 'walk' || !active) {
      return
    }

    active.setEffectiveTimeScale(walkTimeScale)
  }, [clip, walkTimeScale])

  useFrame((_, delta) => {
    const active = activeRef.current

    if (!active) {
      return
    }

    mixer.update(delta)

    if (active.isRunning()) {
      invalidate()
    }
  })
}
