import type React from 'react'

import { OFIS3D_PALETTE } from '../../palette'
import type { Ofis3dSceneDeskProps } from './interfaces'

/** Доля высоты стола под столешницу и толщина ножки в долях ширины/глубины. */
const DESK_TOP_THICKNESS_RATIO = 0.16
const DESK_LEG_SIZE_RATIO = 0.1

/** Четыре ножки стола: имя для ключа и смещение от центра по X и Z. */
const DESK_LEGS: readonly {
  readonly id: string
  readonly sideX: number
  readonly sideZ: number
}[] = [
  { id: 'north-west', sideX: -1, sideZ: -1 },
  { id: 'north-east', sideX: 1, sideZ: -1 },
  { id: 'south-west', sideX: -1, sideZ: 1 },
  { id: 'south-east', sideX: 1, sideZ: 1 },
]

/**
 * Простой рабочий стол агента: столешница на четырёх ножках. Чистая
 * геометрия без интерактива — постоянное место агента в офисе.
 */
export const Ofis3dSceneDesk: React.FC<Ofis3dSceneDeskProps> = ({
  position,
  size,
}) => {
  const [width, height, depth] = size
  const topThickness = height * DESK_TOP_THICKNESS_RATIO
  const legHeight = height - topThickness
  const legWidth = width * DESK_LEG_SIZE_RATIO
  const legDepth = depth * DESK_LEG_SIZE_RATIO
  const legX = width / 2 - legWidth / 2
  const legZ = depth / 2 - legDepth / 2

  return (
    <group name="ofis-3d-desk" position={position}>
      <mesh
        name="ofis-3d-desk-top"
        position={[0, height - topThickness / 2, 0]}
      >
        <boxGeometry args={[width, topThickness, depth]} />
        <meshLambertMaterial color={OFIS3D_PALETTE.deskTop} />
      </mesh>
      {DESK_LEGS.map((leg) => (
        <mesh
          key={leg.id}
          name={`ofis-3d-desk-leg:${leg.id}`}
          position={[leg.sideX * legX, legHeight / 2, leg.sideZ * legZ]}
        >
          <boxGeometry args={[legWidth, legHeight, legDepth]} />
          <meshLambertMaterial color={OFIS3D_PALETTE.deskLeg} />
        </mesh>
      ))}
    </group>
  )
}
