import { createRoomLayout } from '../layout/createRoomLayout'
import { isOfis3dClick, pickOfis3dFloorTile } from './floorPicking'

const layout = createRoomLayout({ columns: 7, rows: 5, tileSize: 1 })

describe('isOfis3dClick', () => {
  it('считает кликом короткое нажатие без смещения указателя', () => {
    expect(isOfis3dClick({ x: 100, y: 100 }, { x: 102, y: 101 })).toBe(true)
  })

  it('не считает кликом перетаскивание камеры', () => {
    expect(isOfis3dClick({ x: 100, y: 100 }, { x: 160, y: 100 })).toBe(false)
  })
})

describe('pickOfis3dFloorTile', () => {
  it('привязывает точку на полу к центру ближайшего тайла', () => {
    expect(pickOfis3dFloorTile({ x: 0.1, z: -0.1 }, layout)).toEqual([0, 0, 0])
    expect(pickOfis3dFloorTile({ x: 1.2, z: 1.1 }, layout)).toEqual([1, 0, 1])
    expect(pickOfis3dFloorTile({ x: -3.4, z: -2.4 }, layout)).toEqual([
      -3, 0, -2,
    ])
  })

  it('не выпускает цель за пределы тайлов пола', () => {
    expect(pickOfis3dFloorTile({ x: 9, z: 9 }, layout)).toEqual([3, 0, 2])
    expect(pickOfis3dFloorTile({ x: -9, z: -9 }, layout)).toEqual([-3, 0, -2])
  })
})
