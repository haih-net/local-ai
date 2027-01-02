import {
  createOfis3dOfficeLayout,
  resolveOfis3dSceneZoom,
  resolveOfis3dSeatGrid,
} from './officeLayout'

describe('resolveOfis3dSeatGrid', () => {
  it('раскладывает места почти квадратной сеткой', () => {
    expect(resolveOfis3dSeatGrid(1)).toEqual({ columns: 1, rows: 1 })
    expect(resolveOfis3dSeatGrid(20)).toEqual({ columns: 5, rows: 4 })
  })

  it('без агентов не бросает мест', () => {
    expect(resolveOfis3dSeatGrid(0)).toEqual({ columns: 0, rows: 0 })
  })
})

describe('createOfis3dOfficeLayout', () => {
  it('оставляет демо-комнату 7×5, пока агентов мало', () => {
    const office = createOfis3dOfficeLayout(['a', 'b', 'c'])

    expect(office.room.columns).toBe(7)
    expect(office.room.rows).toBe(5)
    expect(office.workplaces).toHaveLength(3)
  })

  it('расширяет комнату под 20 агентов и даёт каждому своё место', () => {
    const ids = Array.from({ length: 20 }, (_, index) => `agent-${index}`)
    const office = createOfis3dOfficeLayout(ids)

    expect(office.room.columns).toBe(10)
    expect(office.room.rows).toBe(8)
    expect(office.workplaces).toHaveLength(20)

    const seats = new Set(
      office.workplaces.map((workplace) => workplace.seatPosition.join(':')),
    )

    const desks = new Set(
      office.workplaces.map((workplace) => workplace.deskPosition.join(':')),
    )

    expect(seats.size).toBe(20)
    expect(desks.size).toBe(20)
  })

  it('ставит стол в глубине, а аватар — на тайл перед ним', () => {
    const office = createOfis3dOfficeLayout(['a'])
    const workplace = office.workplaces[0]

    if (workplace === undefined) {
      throw new Error('нет рабочего места')
    }

    expect(workplace.deskPosition[2]).toBe(workplace.seatPosition[2] - 1)
    expect(workplace.deskPosition[0]).toBe(workplace.seatPosition[0])
    expect(workplace.seatPosition[1]).toBe(0)
  })

  it('расставляет места детерминированно по порядку агентов', () => {
    const first = createOfis3dOfficeLayout(['a', 'b', 'c'])
    const second = createOfis3dOfficeLayout(['a', 'b', 'c'])

    expect(second).toEqual(first)
    expect(first.workplaces.map((workplace) => workplace.agentId)).toEqual([
      'a',
      'b',
      'c',
    ])
  })
})

describe('resolveOfis3dSceneZoom', () => {
  it('базовую комнату показывает с базовым зумом, большую — мельче', () => {
    const base = createOfis3dOfficeLayout(['a']).room
    const big = createOfis3dOfficeLayout(
      Array.from({ length: 20 }, (_, index) => `agent-${index}`),
    ).room

    expect(resolveOfis3dSceneZoom(base)).toBe(64)
    expect(resolveOfis3dSceneZoom(big)).toBeLessThan(64)
    expect(resolveOfis3dSceneZoom(big)).toBeGreaterThanOrEqual(24)
  })
})
