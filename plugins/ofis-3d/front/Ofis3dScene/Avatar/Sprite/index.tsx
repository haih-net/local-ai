import { useFrame, useLoader, useThree } from '@react-three/fiber'
import type React from 'react'
import { useEffect, useRef } from 'react'
import {
  ClampToEdgeWrapping,
  DoubleSide,
  Euler,
  NearestFilter,
  Quaternion,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three'
import type { Mesh } from 'three'

import { resolveOfis3dAvatarClipPlayback } from '../../../animation/clips'
import type { Ofis3dSceneAvatarSpriteProps } from './interfaces'

/** Мировые координаты меша и угол родителя: переиспользуются, чтобы не мусорить в кадре. */
const worldPosition = new Vector3()
const parentQuaternion = new Quaternion()
const parentEuler = new Euler()

/**
 * Спрайт-аватар из полосы кадров: плоскость в рост аватара, которая всегда
 * развёрнута к камере (поворот только вокруг Y) и проигрывает кадры клипа по
 * темпу из контракта. Число кадров — по ширине полосы, кадр 96×96 берётся
 * сдвигом текстуры. Ходьба и посадка идут по кругу, покой и жест —
 * один раз, как и клипы GLB; кадры сцены (`frameloop="demand"`) запрашиваются
 * только пока клип играет.
 */
export const Ofis3dSceneAvatarSprite: React.FC<
  Ofis3dSceneAvatarSpriteProps
> = ({ sheet, clip, height }) => {
  const texture = useLoader(TextureLoader, sheet.url)
  const meshRef = useRef<Mesh>(null)
  const frameRef = useRef(0)
  const timeRef = useRef(0)
  const invalidate = useThree((state) => state.invalidate)

  const frames = Math.max(1, sheet.frames)

  useEffect(() => {
    texture.colorSpace = SRGBColorSpace
    texture.magFilter = NearestFilter
    texture.minFilter = NearestFilter
    texture.generateMipmaps = false
    texture.wrapS = ClampToEdgeWrapping
    texture.wrapT = ClampToEdgeWrapping
    texture.repeat.set(1 / frames, 1)
    texture.offset.set(0, 0)
    texture.needsUpdate = true
    invalidate()
  }, [frames, invalidate, texture])

  useEffect(() => {
    frameRef.current = 0
    timeRef.current = 0
    texture.offset.set(0, 0)
    invalidate()
  }, [clip, frames, invalidate, texture])

  useFrame(({ camera }, delta) => {
    const mesh = meshRef.current

    if (mesh) {
      mesh.getWorldPosition(worldPosition)

      const cameraAzimuth = Math.atan2(
        camera.position.x - worldPosition.x,
        camera.position.z - worldPosition.z,
      )

      const parent = mesh.parent
      const parentAzimuth = parent
        ? parentEuler.setFromQuaternion(
            parent.getWorldQuaternion(parentQuaternion),
            'YXZ',
          ).y
        : 0

      mesh.rotation.y = cameraAzimuth - parentAzimuth
    }

    const fps = sheet.fps
    const playback = resolveOfis3dAvatarClipPlayback(clip)
    const step = 1 / fps

    if (fps <= 0 || frames <= 1) {
      return
    }

    let frame = frameRef.current
    let time = timeRef.current + delta
    let advanced = false

    while (time >= step) {
      time -= step

      if (frame + 1 < frames) {
        frame += 1
        advanced = true
      } else if (playback === 'loop') {
        frame = 0
        advanced = true
      } else {
        time = 0

        break
      }
    }

    timeRef.current = time

    if (advanced) {
      frameRef.current = frame
      texture.offset.x = frame / frames
      invalidate()
    } else if (playback === 'loop') {
      invalidate()
    }
  })

  return (
    <mesh
      ref={meshRef}
      name="ofis-3d-avatar-sprite"
      position={[0, height / 2, 0]}
    >
      <planeGeometry args={[height, height]} />
      <meshBasicMaterial
        alphaTest={0.5}
        map={texture}
        side={DoubleSide}
        toneMapped={false}
        transparent
      />
    </mesh>
  )
}
