/** Трёхмерная точка или размер сцены в мировых единицах. */
export type Ofis3dVec3 = readonly [number, number, number]

/** Параметры раскладки комнаты: сетка тайлов, пол и стены. */
export interface Ofis3dRoomLayoutOptions {
  /** Число тайлов по оси X. */
  readonly columns?: number
  /** Число тайлов по оси Z. */
  readonly rows?: number
  /** Размер одного тайла в мировых единицах. */
  readonly tileSize?: number
  /** Зазор между тайлами, через который видно основание пола. */
  readonly tileGap?: number
  /** Толщина плитки пола. */
  readonly tileThickness?: number
  /** Толщина основания под тайлами. */
  readonly plinthDepth?: number
  /** Высота стен комнаты. */
  readonly wallHeight?: number
  /** Толщина стен комнаты. */
  readonly wallThickness?: number
}

/** Один тайл пола с координатами центра и оттенком шахматной раскладки. */
export interface Ofis3dTile {
  readonly column: number
  readonly row: number
  readonly position: Ofis3dVec3
  readonly tone: 'light' | 'dark'
}

/** Стена комнаты: северная (вдоль X) или западная (вдоль Z). */
export interface Ofis3dWall {
  readonly side: 'north' | 'west'
  readonly position: Ofis3dVec3
  readonly size: Ofis3dVec3
}

/** Готовая раскладка комнаты, не зависящая от three и React. */
export interface Ofis3dRoomLayout {
  readonly columns: number
  readonly rows: number
  readonly tileSize: number
  readonly tileGap: number
  readonly tileDimensions: Ofis3dVec3
  readonly plinth: { readonly position: Ofis3dVec3; readonly size: Ofis3dVec3 }
  readonly tiles: readonly Ofis3dTile[]
  readonly walls: readonly Ofis3dWall[]
  /** Точка, куда смотрит камера при старте. */
  readonly focus: Ofis3dVec3
  /** Центр тайла, на котором стоит аватар. */
  readonly avatarPosition: Ofis3dVec3
  /** Высота спрайта аватара: чуть выше тайла, чтобы читался в масштабе комнаты. */
  readonly avatarHeight: number
}

/** Сетка рабочих мест офиса: сколько мест в ряду и сколько рядов. */
export interface Ofis3dSeatGrid {
  readonly columns: number
  readonly rows: number
}

/** Рабочее место агента: тайл, где он стоит, и стол перед ним. */
export interface Ofis3dWorkplace {
  readonly agentId: string
  /** Порядковый номер агента в стабильном списке — он же номер места. */
  readonly index: number
  /** Центр тайла, на котором стоит аватар. */
  readonly seatPosition: Ofis3dVec3
  /** Центр тайла, на котором стоит стол. */
  readonly deskPosition: Ofis3dVec3
  /** Размер столешницы: ширина, высота ножек, глубина. */
  readonly deskSize: Ofis3dVec3
}

/** Раскладка офиса под всех агентов: комната и постоянные рабочие места. */
export interface Ofis3dOfficeLayout {
  readonly room: Ofis3dRoomLayout
  readonly workplaces: readonly Ofis3dWorkplace[]
}
