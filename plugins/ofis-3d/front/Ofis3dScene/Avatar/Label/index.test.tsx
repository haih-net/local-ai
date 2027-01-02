import ReactThreeTestRenderer from '@react-three/test-renderer'
import { vi } from 'vitest'

import { createOfis3dNameLabelTexture } from './createNameLabelTexture'
import { Ofis3dSceneAvatarLabel } from '.'

/** Фейковый 2D-контекст: в jsdom без canvas его нет, а подписи нужны тесты. */
const createContextStub = (): {
  readonly context: Record<string, unknown>
  readonly fills: string[]
} => {
  const fills: string[] = []
  const context: Record<string, unknown> = {
    font: '',
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    globalAlpha: 1,
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(() => {
      fills.push(String(context.fillStyle))
    }),
    fillText: vi.fn(),
    measureText: (text: string) => {
      const size = Number(/(\d+)px/.exec(String(context.font))?.[1] ?? 28)

      return { width: text.length * size * 0.5 }
    },
  }

  return { context, fills }
}

describe('Ofis3dSceneAvatarLabel', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('рисует подпись именем агента над головой', async () => {
    const { context } = createContextStub()

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    )

    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarLabel height={1.35} name="Tech Lead" tileSize={1} />,
    )

    const label = renderer.scene.find(
      (node) => node.props.name === 'ofis-3d-avatar-label',
    )

    // имя из 9 символов: ширина полотна 126 + 2×12 = 150 px
    expect(label).toBeDefined()
    expect(label?.instance.scale.x).toBeCloseTo((150 / 64) * 0.55)
    expect(label?.instance.scale.y).toBeCloseTo(0.55)
    expect(label?.instance.position.y).toBeCloseTo(1.35 + 0.14 + 0.55 / 2)
    expect(context.fillText).toHaveBeenCalledWith('Tech Lead', 75, 32, 126)
  })

  it('делает плашку короткого имени уже, чтобы подписи не перекрывались', () => {
    const { context } = createContextStub()

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    )

    const shortTexture = createOfis3dNameLabelTexture({ name: 'HR' })
    const longTexture = createOfis3dNameLabelTexture({
      name: 'Фронтенд-программист',
    })

    expect(shortTexture?.image.width).toBe(96)
    expect(longTexture?.image.width).toBeGreaterThan(
      shortTexture?.image.width ?? 0,
    )
  })

  it('переносит длинное имя на две строки, чтобы плашка не лезла на соседей', () => {
    const { context } = createContextStub()

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    )

    const texture = createOfis3dNameLabelTexture({
      name: 'Фронтенд-программист',
    })

    // «программист» в 11 символов не влезает в 144 px шрифтом 28 px — шрифт 26 px
    expect(texture?.image.height).toBe(100)
    expect(texture?.image.width).toBe(167)
    expect(context.fillText).toHaveBeenCalledWith('Фронтенд-', 83.5, 30, 143)
    expect(context.fillText).toHaveBeenCalledWith('программист', 83.5, 70, 143)
  })

  it('выделяет подпись выбранного агента акцентным фоном', () => {
    const { context, fills } = createContextStub()

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    )

    createOfis3dNameLabelTexture({ name: 'CEO', selected: true })

    expect(fills[0]).toBe('#1f7a4d')
  })

  it('не падает и ничего не рисует, когда 2D-контекста нет', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)

    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarLabel height={1.35} name="CEO" tileSize={1} />,
    )

    expect(
      renderer.scene.findAll(
        (node) => node.props.name === 'ofis-3d-avatar-label',
      ),
    ).toHaveLength(0)
  })
})
