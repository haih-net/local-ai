import ReactThreeTestRenderer, { act } from '@react-three/test-renderer'
import { vi } from 'vitest'

import { OFIS3D_AGENT_USER_DATA_KEY } from '../../picking/agentPicking'
import { Ofis3dSceneAvatar } from '.'

interface RecordedModelProps {
  readonly modelUrl: string
  readonly height: number
  readonly clip: string
  readonly walkTimeScale: number
}

interface RecordedLabelProps {
  readonly name: string
  readonly height: number
  readonly tileSize: number
  readonly selected: boolean
}

const modelProps: RecordedModelProps[] = []
const labelProps: RecordedLabelProps[] = []

vi.mock('./Model', () => ({
  Ofis3dSceneAvatarModel: (props: RecordedModelProps): React.ReactElement => {
    modelProps.push(props)

    return <group name="ofis-3d-avatar-model" />
  },
}))

vi.mock('./Label', () => ({
  Ofis3dSceneAvatarLabel: (props: RecordedLabelProps): React.ReactElement => {
    labelProps.push(props)

    return <sprite name="ofis-3d-avatar-label" />
  },
}))

/** Находит узел сцены по имени, заданному компонентом. */
const findByName = (
  renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>,
  name: string,
) => renderer.scene.find((node) => node.props.name === name)

/** Последний клип, который получила модель. */
const lastClip = (): string | undefined => modelProps.at(-1)?.clip

describe('Ofis3dSceneAvatar', () => {
  beforeEach(() => {
    modelProps.length = 0
    labelProps.length = 0
  })

  it('ставит группу аватара на тайл и отдаёт модели рост и клип покоя', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatar
        agentId="agent-1"
        avatarUrl="/avatar.glb"
        height={1.35}
        position={[0, 0, 0]}
      />,
    )

    const avatar = findByName(renderer, 'ofis-3d-avatar')

    expect(avatar?.instance.position.toArray()).toEqual([0, 0, 0])
    expect(findByName(renderer, 'ofis-3d-avatar-model')).toBeDefined()
    expect(modelProps.at(-1)).toMatchObject({
      modelUrl: '/avatar.glb',
      height: 1.35,
      clip: 'idle',
    })
  })

  it('помечает группу аватара id агента, чтобы клик в сцене его узнавал', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatar
        agentId="agent-42"
        avatarUrl="/avatar.glb"
        height={1.35}
        position={[0, 0, 0]}
      />,
    )

    const avatar = findByName(renderer, 'ofis-3d-avatar')

    expect(avatar?.instance.userData[OFIS3D_AGENT_USER_DATA_KEY]).toBe(
      'agent-42',
    )
  })

  it('в покое не показывает ни подсветки, ни подписи, если агент не назван и не выбран', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatar
        agentId="agent-1"
        avatarUrl="/avatar.glb"
        height={1.35}
        position={[0, 0, 0]}
      />,
    )

    expect(
      renderer.scene.findAll(
        (node) => node.props.name === 'ofis-3d-selection-ring',
      ),
    ).toHaveLength(0)
    expect(
      renderer.scene.findAll(
        (node) => node.props.name === 'ofis-3d-avatar-label',
      ),
    ).toHaveLength(0)
    expect(labelProps).toHaveLength(0)
  })

  it('показывает подпись имени и подсветку выбранного', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatar
        agentId="agent-1"
        avatarUrl="/avatar.glb"
        height={1.35}
        name="Tech Lead"
        position={[0, 0, 0]}
        selected
        tileSize={1}
      />,
    )

    expect(findByName(renderer, 'ofis-3d-selection-ring')).toBeDefined()
    expect(findByName(renderer, 'ofis-3d-avatar-label')).toBeDefined()
    expect(labelProps.at(-1)).toMatchObject({
      name: 'Tech Lead',
      height: 1.35,
      tileSize: 1,
      selected: true,
    })
  })

  it('ускоряет клип ходьбы под скорость движения, считая тайл из роста модели', async () => {
    await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatar
        agentId="agent-1"
        avatarUrl="/avatar.glb"
        height={2.7}
        position={[0, 0, 0]}
        speed={1.5}
      />,
    )

    // рост 2.7 — это два тайла, клип идёт 0.86 × 2 = 1.72 единицы/с
    expect(modelProps.at(-1)?.walkTimeScale).toBeCloseTo(1.5 / 1.72)
  })

  it('идёт к точке с клипом walk и на приходе возвращается в покой', async () => {
    const onArrive = vi.fn()
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatar
        agentId="agent-1"
        avatarUrl="/avatar.glb"
        height={1.35}
        position={[0, 0, 0]}
        speed={1.5}
        target={[1, 0, 0]}
        onArrive={onArrive}
      />,
    )

    const avatar = findByName(renderer, 'ofis-3d-avatar')

    await act(async () => {
      await renderer.advanceFrames(2, 0.1)
    })

    expect(avatar?.instance.position.x).toBeCloseTo(0.3)
    expect(lastClip()).toBe('walk')

    await act(async () => {
      await renderer.advanceFrames(8, 0.1)
    })

    expect(avatar?.instance.position.toArray()).toEqual([1, 0, 0])
    expect(onArrive).toHaveBeenCalledTimes(1)
    expect(lastClip()).toBe('idle')
  })

  it('поворачивает аватар лицом по направлению движения', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatar
        agentId="agent-1"
        avatarUrl="/avatar.glb"
        height={1.35}
        position={[0, 0, 0]}
        target={[0, 0, -2]}
      />,
    )

    const avatar = findByName(renderer, 'ofis-3d-avatar')

    await renderer.advanceFrames(1, 0.1)

    expect(avatar?.instance.rotation.y).toBeCloseTo(Math.PI)
  })
})
