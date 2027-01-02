import { useLoader } from '@react-three/fiber'
import type React from 'react'
import { useMemo } from 'react'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'

import { OFIS3D_AVATAR_MODEL_HEIGHT_TILES } from '../../../animation/clips'
import { useOfis3dAvatarAnimation } from './hooks/useOfis3dAvatarAnimation'
import type { Ofis3dSceneAvatarModelProps } from './interfaces'

/**
 * Модель аватара из GLB: скелет с клипами `idle`/`walk`/`sit`/`gesture` и
 * пиксель-арт текстурой. Клип приходит пропсом и проигрывается через
 * `AnimationMixer` кроссфейдом; масштаб подгоняется от роста модели в
 * контракте (1.35 тайла) к `height`, ступни модели стоят на `y = 0`, лицо
 * смотрит вдоль +Z — поворот задаёт группа аватара. Модель клонируется под
 * каждого аватара: один GLB (например, фолбэк) может стоять на сцене много
 * раз, а объект three у одного родителя бывает только один.
 */
export const Ofis3dSceneAvatarModel: React.FC<Ofis3dSceneAvatarModelProps> = ({
  modelUrl,
  height,
  clip,
  walkTimeScale = 1,
}) => {
  const gltf = useLoader(GLTFLoader, modelUrl)
  const model = useMemo(() => cloneSkeleton(gltf.scene), [gltf.scene])
  const scale = height / OFIS3D_AVATAR_MODEL_HEIGHT_TILES

  useOfis3dAvatarAnimation({
    root: model,
    clips: gltf.animations,
    clip,
    walkTimeScale,
  })

  return (
    <group name="ofis-3d-avatar-model" scale={[scale, scale, scale]}>
      <primitive object={model} />
    </group>
  )
}
