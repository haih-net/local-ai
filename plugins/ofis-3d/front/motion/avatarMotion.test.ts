import {
  createOfis3dAvatarMotion,
  stepOfis3dAvatarMotion,
} from './avatarMotion'

const TILE_SIZE = 1
const SPEED = 1.5 * TILE_SIZE

describe('stepOfis3dAvatarMotion', () => {
  it('ведёт аватар по прямой со скоростью 1.5 тайла в секунду', () => {
    const motion = createOfis3dAvatarMotion([0, 0])
    const next = stepOfis3dAvatarMotion(motion, [3, 0], 1, SPEED)

    expect(next.position[0]).toBeCloseTo(1.5)
    expect(next.position[1]).toBeCloseTo(0)
    expect(next.moving).toBe(true)
  })

  it('поворачивает аватар лицом по направлению движения', () => {
    const motion = createOfis3dAvatarMotion([0, 0])

    expect(
      stepOfis3dAvatarMotion(motion, [0, 2], 0.1, SPEED).facing,
    ).toBeCloseTo(0)
    expect(
      stepOfis3dAvatarMotion(motion, [2, 0], 0.1, SPEED).facing,
    ).toBeCloseTo(Math.PI / 2)
    expect(
      stepOfis3dAvatarMotion(motion, [-2, 0], 0.1, SPEED).facing,
    ).toBeCloseTo(-Math.PI / 2)
  })

  it('встаёт точно в цель и переходит в покой, когда шаг её достигает', () => {
    const motion = createOfis3dAvatarMotion([0, 0])
    const next = stepOfis3dAvatarMotion(motion, [0, 1], 1, SPEED)

    expect(next.position).toEqual([0, 1])
    expect(next.moving).toBe(false)
  })

  it('на ходу разворачивается к новой точке', () => {
    const motion = createOfis3dAvatarMotion([0, 0])
    const walking = stepOfis3dAvatarMotion(motion, [3, 0], 1, SPEED)
    const redirected = stepOfis3dAvatarMotion(walking, [1.5, 3], 1, SPEED)

    expect(redirected.position[0]).toBeCloseTo(1.5)
    expect(redirected.position[1]).toBeCloseTo(1.5)
    expect(redirected.facing).toBeCloseTo(0)
    expect(redirected.moving).toBe(true)
  })

  it('считает покоем состояние без движения к цели', () => {
    const motion = createOfis3dAvatarMotion([0.5, -0.5], 1)
    const next = stepOfis3dAvatarMotion(motion, [0.5, -0.5], 0.16, SPEED)

    expect(next).toEqual({ position: [0.5, -0.5], facing: 1, moving: false })
  })
})
