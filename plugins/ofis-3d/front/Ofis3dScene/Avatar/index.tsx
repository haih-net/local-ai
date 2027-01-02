import type React from 'react'

import { resolveOfis3dAvatarWalkTimeScale } from '../../animation/clips'
import { OFIS3D_AVATAR_SPEED_TILES_PER_SECOND } from '../../motion/avatarMotion'
import { OFIS3D_PALETTE } from '../../palette'
import { OFIS3D_AGENT_USER_DATA_KEY } from '../../picking/agentPicking'
import { Ofis3dSceneMarker } from '../Marker'
import { Ofis3dSceneAvatarBoundary } from './Boundary'
import { useOfis3dAvatarMotion } from './hooks/useOfis3dAvatarMotion'
import { Ofis3dSceneAvatarLabel } from './Label'
import { Ofis3dSceneAvatarModel } from './Model'
import type { Ofis3dSceneAvatarProps } from './interfaces'

/** Доли тайла под кольцо подсветки выбранного: вокруг ног, шире маркера цели. */
const SELECTION_INNER_RATIO = 0.4
const SELECTION_OUTER_RATIO = 0.52

/**
 * Аватар агента на полу комнаты: GLB-модель со скелетом, подпись имени и
 * подсветка выбора. Идёт к точке пола по прямой и поворачивается лицом по
 * движению (модель смотрит вдоль +Z), клип (`idle`/`walk`) выбирается из
 * `resolveOfis3dAvatarClip`, а скорость клипа ходьбы подгоняется под скорость
 * движения — ноги не скользят. Клик по аватару в сцене находит его по
 * `userData` группы, поэтому подпись и кольцо тоже относятся к агенту.
 */
export const Ofis3dSceneAvatar: React.FC<Ofis3dSceneAvatarProps> = ({
  agentId,
  name,
  avatarUrl,
  position,
  height,
  tileSize = 1,
  selected = false,
  target = null,
  speed = OFIS3D_AVATAR_SPEED_TILES_PER_SECOND,
  onArrive,
}) => {
  const { groupRef, clip } = useOfis3dAvatarMotion({
    start: position,
    target,
    speed,
    onArrive,
  })

  const walkTimeScale = resolveOfis3dAvatarWalkTimeScale({ speed, height })

  return (
    <group
      ref={groupRef}
      name="ofis-3d-avatar"
      userData={{ [OFIS3D_AGENT_USER_DATA_KEY]: agentId }}
    >
      {selected ? (
        <Ofis3dSceneMarker
          color={OFIS3D_PALETTE.selection}
          innerRatio={SELECTION_INNER_RATIO}
          name="ofis-3d-selection-ring"
          outerRatio={SELECTION_OUTER_RATIO}
          position={[0, 0, 0]}
          tileSize={tileSize}
        />
      ) : null}
      <Ofis3dSceneAvatarBoundary height={height}>
        <Ofis3dSceneAvatarModel
          modelUrl={avatarUrl}
          height={height}
          clip={clip}
          walkTimeScale={walkTimeScale}
        />
      </Ofis3dSceneAvatarBoundary>
      {name === undefined ? null : (
        <Ofis3dSceneAvatarLabel
          name={name}
          height={height}
          tileSize={tileSize}
          selected={selected}
        />
      )}
    </group>
  )
}
