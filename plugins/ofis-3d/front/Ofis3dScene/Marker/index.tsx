import type React from 'react'

import { OFIS3D_PALETTE } from '../../palette'
import type { Ofis3dSceneMarkerProps } from './interfaces'

/** Высота кольца над полом: чуть выше тайлов, чтобы оно не тонуло в них. */
const MARKER_LIFT = 0.02

/** Доли размера тайла для внутреннего и внешнего радиуса кольца цели. */
const MARKER_INNER_RATIO = 0.22
const MARKER_OUTER_RATIO = 0.32

/** Сегментов в кольце: достаточно для ровной окружности в изометрии. */
const MARKER_SEGMENTS = 32

/**
 * Показывает плоское кольцо на полу комнаты: цель движения аватара или
 * подсветку выбранного. Чистая геометрия без анимации — сцена в покое не
 * перерисовывается.
 */
export const Ofis3dSceneMarker: React.FC<Ofis3dSceneMarkerProps> = ({
  position,
  tileSize = 1,
  name = 'ofis-3d-target-marker',
  color = OFIS3D_PALETTE.marker,
  innerRatio = MARKER_INNER_RATIO,
  outerRatio = MARKER_OUTER_RATIO,
}) => (
  <group
    name={name}
    position={[position[0], MARKER_LIFT, position[2]]}
    rotation={[-Math.PI / 2, 0, 0]}
  >
    <mesh name={`${name}-ring`}>
      <ringGeometry
        args={[tileSize * innerRatio, tileSize * outerRatio, MARKER_SEGMENTS]}
      />
      <meshBasicMaterial
        color={color}
        depthWrite={false}
        opacity={0.95}
        transparent
      />
    </mesh>
  </group>
)
