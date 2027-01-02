import ReactThreeTestRenderer from '@react-three/test-renderer'
import { Texture } from 'three'
import { beforeEach, vi } from 'vitest'

import { Ofis3dSceneAvatarSprite } from '.'

const mocks = vi.hoisted(() => ({
  texture: null as unknown as Texture,
}))

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>()

  return {
    ...actual,
    useLoader: () => mocks.texture,
  }
})

/** Текстура полосы: содержимое в тесте не нужно, важны повторы и сдвиг. */
const createTexture = (): Texture => new Texture()

/** Лист из 4 кадров, как его отдаёт манифест `sheet.mjs`. */
const sheet = { url: '/sheet.png', frames: 4, fps: 8 }

/** Находит узел сцены по имени, заданному компонентом. */
const findByName = (
  renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>,
  name: string,
) => renderer.scene.find((node) => node.props.name === name)

describe('Ofis3dSceneAvatarSprite', () => {
  beforeEach(() => {
    mocks.texture = createTexture()
  })

  it('ставит плоскость в рост аватара на пол и показывает один кадр полосы', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarSprite sheet={sheet} clip="idle" height={1.35} />,
    )

    const mesh = findByName(renderer, 'ofis-3d-avatar-sprite')

    expect(mesh?.instance.position.toArray()).toEqual([0, 0.675, 0])
    expect(mocks.texture.repeat.toArray()).toEqual([0.25, 1])
    expect(mocks.texture.offset.toArray()).toEqual([0, 0])
  })

  it('переставляет кадр по темпу клипа ходьбы', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarSprite sheet={sheet} clip="walk" height={1.35} />,
    )

    await ReactThreeTestRenderer.act(async () => {
      renderer.advanceFrames(1, 1 / 8)
    })

    expect(mocks.texture.offset.x).toBeCloseTo(0.25)
  })

  it('покой играет один раз и замирает на последнем кадре', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarSprite sheet={sheet} clip="idle" height={1.35} />,
    )

    await ReactThreeTestRenderer.act(async () => {
      renderer.advanceFrames(1, 1 / 4)
      renderer.advanceFrames(1, 1 / 4)
      renderer.advanceFrames(1, 1 / 4)
      renderer.advanceFrames(1, 1 / 4)
      renderer.advanceFrames(1, 1 / 4)
    })

    // Полоса из 4 кадров: покой доходит до последнего кадра и дальше не крутится.
    expect(mocks.texture.offset.x).toBeCloseTo(0.75)
  })
})
