import {
  DEFAULT_OFIS3D_ROOM_LAYOUT,
  createRoomLayout,
} from './createRoomLayout'
import type {
  Ofis3dOfficeLayout,
  Ofis3dRoomLayout,
  Ofis3dSeatGrid,
  Ofis3dVec3,
  Ofis3dWorkplace,
} from './interfaces'

/** Минимальный размер комнаты: пока агентов мало, остаётся демо-комната 7×5. */
const MIN_COLUMNS = 7
const MIN_ROWS = 5

/** Сколько тайлов занимает одно рабочее место по ширине (стол/аватар и проход). */
const SEAT_COLUMN_SPAN = 2

/** Сколько тайлов занимает место по глубине (стол в глубине, аватар перед ним). */
const SEAT_ROW_SPAN = 2

/** Доля тайла под ширину и глубину столешницы. */
const DESK_WIDTH_RATIO = 0.62
const DESK_DEPTH_RATIO = 0.42

/** Высота стола в мировых единицах: чуть ниже колена аватара ростом 1.35 тайла. */
const DESK_HEIGHT = 0.46

/** Базовый зум камеры для комнаты 7×5: столько пикселей на мировую единицу. */
export const OFIS3D_SCENE_ZOOM = 64

/** Нижняя граница авто-зума: дальше комната перестаёт читаться. */
const MIN_SCENE_ZOOM = 24

/** Сумма сторон базовой комнаты 7×5, под которую подобран базовый зум. */
const BASE_ROOM_SPAN =
  DEFAULT_OFIS3D_ROOM_LAYOUT.columns + DEFAULT_OFIS3D_ROOM_LAYOUT.rows

/** Считает сетку рабочих мест: почти квадратную, чтобы комната росла компактно. */
export const resolveOfis3dSeatGrid = (seats: number): Ofis3dSeatGrid => {
  if (seats <= 0) {
    return { columns: 0, rows: 0 }
  }

  const columns = Math.ceil(Math.sqrt(seats))

  return { columns, rows: Math.ceil(seats / columns) }
}

/** Переводит тайл комнаты в мировую точку его центра на уровне пола. */
const tileCenter = (
  room: Ofis3dRoomLayout,
  column: number,
  row: number,
): Ofis3dVec3 => [
  (column - (room.columns - 1) / 2) * room.tileSize,
  0,
  (row - (room.rows - 1) / 2) * room.tileSize,
]

/**
 * Строит офис под всех агентов: комната расширяется по числу рабочих мест,
 * у каждого агента постоянное место — стол в глубине и тайл перед ним.
 * Расстановка детерминирована: место зависит только от позиции в списке.
 */
export const createOfis3dOfficeLayout = (
  agentIds: readonly string[],
): Ofis3dOfficeLayout => {
  const grid = resolveOfis3dSeatGrid(agentIds.length)
  const columns = Math.max(MIN_COLUMNS, grid.columns * SEAT_COLUMN_SPAN)
  const rows = Math.max(MIN_ROWS, grid.rows * SEAT_ROW_SPAN)
  const room = createRoomLayout({ columns, rows })

  const workplaces: Ofis3dWorkplace[] = agentIds.map((agentId, index) => {
    const seatColumn =
      grid.columns === 0 ? 0 : (index % grid.columns) * SEAT_COLUMN_SPAN

    const seatRow =
      grid.columns === 0 ? 0 : Math.floor(index / grid.columns) * SEAT_ROW_SPAN

    return {
      agentId,
      index,
      seatPosition: tileCenter(room, seatColumn, seatRow + 1),
      deskPosition: tileCenter(room, seatColumn, seatRow),
      deskSize: [
        room.tileSize * DESK_WIDTH_RATIO,
        DESK_HEIGHT,
        room.tileSize * DESK_DEPTH_RATIO,
      ],
    }
  })

  return { room, workplaces }
}

/**
 * Подбирает стартовый зум ортокамеры под размер комнаты: демо-комната 7×5
 * идёт с базовым зумом, большая комната — с уменьшенным, чтобы все агенты
 * помещались в окно без ручного зума.
 */
export const resolveOfis3dSceneZoom = (room: Ofis3dRoomLayout): number => {
  const span = room.columns + room.rows

  if (span <= BASE_ROOM_SPAN) {
    return OFIS3D_SCENE_ZOOM
  }

  return Math.max(
    MIN_SCENE_ZOOM,
    Math.round((OFIS3D_SCENE_ZOOM * BASE_ROOM_SPAN) / span),
  )
}
