import type {
  Ofis3dRoomLayout,
  Ofis3dRoomLayoutOptions,
  Ofis3dTile,
  Ofis3dVec3,
  Ofis3dWall,
} from './interfaces'

/** Параметры комнаты по умолчанию: 7×5 тайлов, один тайл — одна мировая единица. */
const DEFAULT_ROOM_OPTIONS = {
  columns: 7,
  rows: 5,
  tileSize: 1,
  tileGap: 0.08,
  tileThickness: 0.14,
  plinthDepth: 0.3,
  wallHeight: 1.5,
  wallThickness: 0.18,
} as const

/** Сколько тайлов занимает спрайт аватара по высоте. */
const AVATAR_HEIGHT_RATIO = 1.35

/** Строит тайлы пола в шахматном порядке вокруг центра комнаты. */
const createTiles = (
  columns: number,
  rows: number,
  tileSize: number,
  tileThickness: number,
): Ofis3dTile[] => {
  const tiles: Ofis3dTile[] = []

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = (column - (columns - 1) / 2) * tileSize
      const z = (row - (rows - 1) / 2) * tileSize

      tiles.push({
        column,
        row,
        position: [x, -tileThickness / 2, z],
        tone: (column + row) % 2 === 0 ? 'light' : 'dark',
      })
    }
  }

  return tiles
}

/** Строит две видимые стены изометрии: северную вдоль X и западную вдоль Z. */
const createWalls = (
  width: number,
  depth: number,
  wallHeight: number,
  wallThickness: number,
): Ofis3dWall[] => [
  {
    side: 'north',
    position: [0, wallHeight / 2, -depth / 2 - wallThickness / 2],
    size: [width + wallThickness * 2, wallHeight, wallThickness],
  },
  {
    side: 'west',
    position: [-width / 2 - wallThickness / 2, wallHeight / 2, 0],
    size: [wallThickness, wallHeight, depth],
  },
]

/**
 * Считает раскладку изометрической комнаты: тайлы пола, основание, стены,
 * точку взгляда камеры и место аватара на центральном тайле.
 */
export const createRoomLayout = (
  options: Ofis3dRoomLayoutOptions = {},
): Ofis3dRoomLayout => {
  const columns = options.columns ?? DEFAULT_ROOM_OPTIONS.columns
  const rows = options.rows ?? DEFAULT_ROOM_OPTIONS.rows
  const tileSize = options.tileSize ?? DEFAULT_ROOM_OPTIONS.tileSize
  const tileGap = options.tileGap ?? DEFAULT_ROOM_OPTIONS.tileGap
  const tileThickness =
    options.tileThickness ?? DEFAULT_ROOM_OPTIONS.tileThickness

  const plinthDepth = options.plinthDepth ?? DEFAULT_ROOM_OPTIONS.plinthDepth
  const wallHeight = options.wallHeight ?? DEFAULT_ROOM_OPTIONS.wallHeight
  const wallThickness =
    options.wallThickness ?? DEFAULT_ROOM_OPTIONS.wallThickness

  const width = columns * tileSize
  const depth = rows * tileSize
  const tileSide = tileSize - tileGap
  const tileDimensions: Ofis3dVec3 = [tileSide, tileThickness, tileSide]
  const centerColumn = Math.floor((columns - 1) / 2)
  const centerRow = Math.floor((rows - 1) / 2)

  return {
    columns,
    rows,
    tileSize,
    tileGap,
    tileDimensions,
    plinth: {
      position: [0, -tileThickness - plinthDepth / 2, 0],
      size: [width + tileGap, plinthDepth, depth + tileGap],
    },
    tiles: createTiles(columns, rows, tileSize, tileThickness),
    walls: createWalls(width, depth, wallHeight, wallThickness),
    focus: [0, wallHeight * 0.4, 0],
    avatarPosition: [
      (centerColumn - (columns - 1) / 2) * tileSize,
      0,
      (centerRow - (rows - 1) / 2) * tileSize,
    ],
    avatarHeight: tileSize * AVATAR_HEIGHT_RATIO,
  }
}

/** Раскладка комнаты по умолчанию, общая для сцены, историй и тестов. */
export const DEFAULT_OFIS3D_ROOM_LAYOUT = createRoomLayout()
