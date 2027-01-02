import type { Ofis3dRoomLayout, Ofis3dVec3 } from '../layout/interfaces'
import type { Ofis3dFloorPoint, Ofis3dPointerSample } from './interfaces'

/** Высота плоскости пола: тайлы лежат так, что их верхняя грань на нуле. */
export const OFIS3D_FLOOR_PLANE_Y = 0

/** Порог смещения указателя: меньше — клик по полу, больше — вращение камеры. */
export const OFIS3D_CLICK_MOVE_LIMIT_PX = 6

/** Ограничивает номер тайла пределами сетки. */
const clampTile = (value: number, count: number): number =>
  Math.min(Math.max(value, 0), count - 1)

/**
 * Отличает клик от перетаскивания: орбита камеры начинается с того же
 * нажатия, поэтому точку назначения ставит только короткий клик.
 */
export const isOfis3dClick = (
  down: Ofis3dPointerSample,
  up: Ofis3dPointerSample,
): boolean =>
  Math.hypot(up.x - down.x, up.y - down.y) <= OFIS3D_CLICK_MOVE_LIMIT_PX

/**
 * Привязывает точку пересечения луча с полом к центру тайла. Клик мимо
 * комнаты приводит к ближайшему крайнему тайлу — за пределы пола аватар
 * не выходит.
 */
export const pickOfis3dFloorTile = (
  point: Ofis3dFloorPoint,
  layout: Ofis3dRoomLayout,
): Ofis3dVec3 => {
  const halfColumns = (layout.columns - 1) / 2
  const halfRows = (layout.rows - 1) / 2
  const column = clampTile(
    Math.round(point.x / layout.tileSize + halfColumns),
    layout.columns,
  )

  const row = clampTile(
    Math.round(point.z / layout.tileSize + halfRows),
    layout.rows,
  )

  return [
    (column - halfColumns) * layout.tileSize,
    0,
    (row - halfRows) * layout.tileSize,
  ]
}
