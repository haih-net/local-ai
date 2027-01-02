import {
  DEFAULT_OFIS3D_ROOM_LAYOUT,
  createRoomLayout,
} from './createRoomLayout'

describe('createRoomLayout', () => {
  it('раскладывает пол сеткой тайлов в шахматном порядке', () => {
    const layout = createRoomLayout({ columns: 7, rows: 5, tileSize: 1 })

    expect(layout.tiles).toHaveLength(35)
    expect(layout.tiles[0]).toMatchObject({
      column: 0,
      row: 0,
      tone: 'light',
      position: [-3, -0.07, -2],
    })
    expect(layout.tiles[1]).toMatchObject({ column: 1, tone: 'dark' })
  })

  it('ставит аватар в центр центрального тайла', () => {
    const layout = createRoomLayout({ columns: 7, rows: 5, tileSize: 1 })

    expect(layout.avatarPosition).toEqual([0, 0, 0])
    expect(layout.avatarHeight).toBeGreaterThan(layout.tileSize)
  })

  it('ставит стены за пределами сетки тайлов и смотрит камерой в комнату', () => {
    const layout = createRoomLayout({
      columns: 7,
      rows: 5,
      wallHeight: 1.5,
      wallThickness: 0.2,
    })

    const [north, west] = layout.walls

    expect(north).toEqual({
      side: 'north',
      position: [0, 0.75, -2.6],
      size: [7.4, 1.5, 0.2],
    })
    expect(west).toEqual({
      side: 'west',
      position: [-3.6, 0.75, 0],
      size: [0.2, 1.5, 5],
    })
    expect(layout.focus[0]).toBe(0)
    expect(layout.focus[1]).toBeCloseTo(0.6)
    expect(layout.focus[2]).toBe(0)
  })

  it('даёт основание под тайлами чуть больше сетки, чтобы читались зазоры', () => {
    const layout = createRoomLayout({ columns: 7, rows: 5, tileGap: 0.1 })

    expect(layout.tileDimensions).toEqual([0.9, 0.14, 0.9])
    expect(layout.plinth.size).toEqual([7.1, 0.3, 5.1])
    expect(layout.plinth.position[1]).toBeLessThan(-0.14)
  })

  it('собирает раскладку по умолчанию из 7×5 тайлов', () => {
    expect(DEFAULT_OFIS3D_ROOM_LAYOUT.columns).toBe(7)
    expect(DEFAULT_OFIS3D_ROOM_LAYOUT.rows).toBe(5)
    expect(DEFAULT_OFIS3D_ROOM_LAYOUT.tiles).toHaveLength(35)
  })
})
