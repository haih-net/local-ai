import type React from 'react'

import { OFIS3D_PALETTE } from '../../palette'
import { DEFAULT_OFIS3D_ROOM_LAYOUT } from '../../layout/createRoomLayout'
import type { Ofis3dSceneRoomProps } from './interfaces'

/** Цвет стены по её стороне: северная светлее западной, чтобы читался объём. */
const WALL_COLORS = {
  north: OFIS3D_PALETTE.wallNorth,
  west: OFIS3D_PALETTE.wallWest,
} as const

/**
 * Рисует комнату офиса: шахматный пол из тайлов на тёмном основании
 * и две стены изометрии. Чистая геометрия без интерактива и данных.
 */
export const Ofis3dSceneRoom: React.FC<Ofis3dSceneRoomProps> = ({
  layout = DEFAULT_OFIS3D_ROOM_LAYOUT,
}) => (
  <group name="ofis-3d-room">
    <mesh name="ofis-3d-plinth" position={layout.plinth.position}>
      <boxGeometry args={layout.plinth.size} />
      <meshLambertMaterial color={OFIS3D_PALETTE.plinth} />
    </mesh>
    {layout.tiles.map((tile) => (
      <mesh
        key={`tile:${tile.column}:${tile.row}`}
        name={`ofis-3d-tile:${tile.column}:${tile.row}`}
        position={tile.position}
      >
        <boxGeometry args={layout.tileDimensions} />
        <meshLambertMaterial
          color={
            tile.tone === 'light'
              ? OFIS3D_PALETTE.tileLight
              : OFIS3D_PALETTE.tileDark
          }
        />
      </mesh>
    ))}
    {layout.walls.map((wall) => (
      <mesh
        key={`wall:${wall.side}`}
        name={`ofis-3d-wall:${wall.side}`}
        position={wall.position}
      >
        <boxGeometry args={wall.size} />
        <meshLambertMaterial color={WALL_COLORS[wall.side]} />
      </mesh>
    ))}
  </group>
)
