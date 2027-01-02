import ReactThreeTestRenderer, { act } from '@react-three/test-renderer'
import {
  AnimationClip,
  AnimationMixer,
  Group,
  LoopOnce,
  LoopRepeat,
  Mesh,
} from 'three'
import type { AnimationAction } from 'three'
import { afterEach, beforeEach, vi } from 'vitest'

import { Ofis3dSceneAvatarModel } from '.'

const mocks = vi.hoisted(() => ({
  invalidate: vi.fn(),
  gltf: null as unknown,
}))

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>()

  return {
    ...actual,
    useThree: (selector: (state: Record<string, unknown>) => unknown) =>
      actual.useThree((state) =>
        selector({ ...state, invalidate: mocks.invalidate }),
      ),
    useLoader: () => mocks.gltf,
  }
})

/** Мок GLB: сцена с мешем и клипы контракта с длительностями 3D-мастера. */
const createGltf = (): { scene: Group; animations: AnimationClip[] } => {
  const scene = new Group()

  scene.add(new Mesh())

  return {
    scene,
    animations: [
      new AnimationClip('idle', 2, []),
      new AnimationClip('walk', 1, []),
      new AnimationClip('gesture', 1, []),
    ],
  }
}

const actionsByName = new Map<string, AnimationAction>()
const originalClipAction = AnimationMixer.prototype.clipAction
type ClipActionParams = Parameters<typeof originalClipAction>
type ClipActionReturn = ReturnType<typeof originalClipAction>

/** Находит узел сцены по имени, заданному компонентом. */
const findByName = (
  renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>,
  name: string,
) => renderer.scene.find((node) => node.props.name === name)

describe('Ofis3dSceneAvatarModel', () => {
  beforeEach(() => {
    actionsByName.clear()
    mocks.invalidate.mockClear()
    mocks.gltf = createGltf()
    vi.spyOn(AnimationMixer.prototype, 'clipAction').mockImplementation(
      function (
        this: AnimationMixer,
        ...args: ClipActionParams
      ): ClipActionReturn {
        const action = originalClipAction.apply(this, args)
        const [clip] = args

        if (action && typeof clip !== 'string') {
          actionsByName.set(clip.name, action)
        }

        return action
      },
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('масштабирует модель от роста 1.35 тайла к заданному росту', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarModel
        modelUrl="/avatar.glb"
        height={2.7}
        clip="idle"
      />,
    )

    const model = findByName(renderer, 'ofis-3d-avatar-model')

    expect(model?.instance.scale.toArray()).toEqual([2, 2, 2])
  })

  it('клонирует сцену GLB под каждого аватара, чтобы фолбэк мог стоять много раз', async () => {
    const gltf = mocks.gltf as { scene: Group }

    const first = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarModel
        modelUrl="/avatar.glb"
        height={1.35}
        clip="idle"
      />,
    )

    const second = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarModel
        modelUrl="/avatar.glb"
        height={1.35}
        clip="idle"
      />,
    )

    const firstModel = findByName(first, 'ofis-3d-avatar-model')?.instance
    const secondModel = findByName(second, 'ofis-3d-avatar-model')?.instance

    expect(firstModel?.children[0]).not.toBe(gltf.scene)
    expect(secondModel?.children[0]).not.toBe(gltf.scene)
    expect(firstModel?.children[0]).not.toBe(secondModel?.children[0])
  })

  it('в покое отыгрывает idle один раз и перестаёт запрашивать кадры', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarModel
        modelUrl="/avatar.glb"
        height={1.35}
        clip="idle"
      />,
    )

    const idle = actionsByName.get('idle')

    expect(idle?.loop).toBe(LoopOnce)
    expect(idle?.clampWhenFinished).toBe(true)
    expect(idle?.isRunning()).toBe(true)
    expect(mocks.invalidate).toHaveBeenCalled()

    await act(async () => {
      await renderer.advanceFrames(25, 0.1)
    })

    const settled = mocks.invalidate.mock.calls.length

    await act(async () => {
      await renderer.advanceFrames(10, 0.1)
    })

    expect(mocks.invalidate.mock.calls.length).toBe(settled)
  })

  it('в ходьбе крутит walk по кругу со скоростью шага и держит кадры', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarModel
        modelUrl="/avatar.glb"
        height={1.35}
        clip="walk"
        walkTimeScale={1.5 / 0.86}
      />,
    )

    const walk = actionsByName.get('walk')

    expect(walk?.loop).toBe(LoopRepeat)
    expect(walk?.timeScale).toBeCloseTo(1.5 / 0.86)
    expect(walk?.isRunning()).toBe(true)

    mocks.invalidate.mockClear()

    await act(async () => {
      await renderer.advanceFrames(5, 0.1)
    })

    expect(mocks.invalidate).toHaveBeenCalledTimes(5)
  })

  it('переключается с ходьбы в покой кроссфейдом и замирает', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarModel
        modelUrl="/avatar.glb"
        height={1.35}
        clip="walk"
        walkTimeScale={1.5 / 0.86}
      />,
    )

    await act(async () => {
      await renderer.advanceFrames(2, 0.1)
    })

    await act(async () => {
      await renderer.update(
        <Ofis3dSceneAvatarModel
          modelUrl="/avatar.glb"
          height={1.35}
          clip="idle"
        />,
      )
    })

    const idle = actionsByName.get('idle')

    expect(idle?.isRunning()).toBe(true)
    expect(idle?.timeScale).toBe(1)

    await act(async () => {
      await renderer.advanceFrames(25, 0.1)
    })

    expect(idle?.isRunning()).toBe(false)
  })
})
