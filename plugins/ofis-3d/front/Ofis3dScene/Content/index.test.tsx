import ReactThreeTestRenderer, { act } from '@react-three/test-renderer'
import { AnimationClip, Group } from 'three'
import { beforeEach, vi } from 'vitest'

import type { Ofis3dSceneAgent } from '../../interfaces'
import type { Ofis3dVec3 } from '../../layout/interfaces'
import { createOfis3dOfficeLayout } from '../../layout/officeLayout'
import { OFIS3D_AGENT_USER_DATA_KEY } from '../../picking/agentPicking'
import { Ofis3dSceneContent } from '.'

const agents: readonly Ofis3dSceneAgent[] = [
  { id: 'a', name: 'Агент A', avatarUrl: '/a.glb' },
  { id: 'b', name: 'Агент B', avatarUrl: '/b.glb' },
  { id: 'c', name: 'Агент C', avatarUrl: '/c.glb' },
]

const office = createOfis3dOfficeLayout(agents.map((agent) => agent.id))
const zoom = 64

const controlsTargets: Array<number[]> = []
let pickFloor: ((point: Ofis3dVec3) => void) | null = null
let pickAgent: ((agentId: string) => void) | undefined
let openAgent: ((agentId: string) => void) | undefined

vi.mock('three/examples/jsm/controls/OrbitControls.js', () => ({
  OrbitControls: class {
    readonly target = {
      set: (...values: number[]): void => {
        controlsTargets.push(values)
      },
    }
    enablePan = true
    enableDamping = true
    rotateSpeed = 1
    zoomSpeed = 1
    minZoom = 0
    maxZoom = 0
    minPolarAngle = 0
    maxPolarAngle = Math.PI
    update = (): void => undefined
    addEventListener = (): void => undefined
    removeEventListener = (): void => undefined
    dispose = (): void => undefined
  },
}))

vi.mock('../Pointer', () => ({
  Ofis3dScenePointer: (props: {
    onPickFloor: (point: Ofis3dVec3) => void
    onPickAgent?: (agentId: string) => void
    onOpenAgent?: (agentId: string) => void
  }): null => {
    pickFloor = props.onPickFloor
    pickAgent = props.onPickAgent
    openAgent = props.onOpenAgent

    return null
  },
}))

vi.mock('../Avatar/Label', () => ({
  Ofis3dSceneAvatarLabel: (): null => null,
}))

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>()

  return {
    ...actual,
    useLoader: (): { scene: Group; animations: AnimationClip[] } => ({
      scene: new Group(),
      animations: [
        new AnimationClip('idle', 2, []),
        new AnimationClip('walk', 1, []),
      ],
    }),
  }
})

/** Находит узлы сцены по имени, заданному компонентом. */
const findAllByName = (
  renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>,
  name: string,
) => renderer.scene.findAll((node) => node.props.name === name)

/** Отдаёт стартовый тайл рабочего места по номеру агента в списке. */
const seatPositionOf = (index: number): number[] => {
  const workplace = office.workplaces[index]

  if (workplace === undefined) {
    throw new Error(`Нет рабочего места ${index}`)
  }

  return [...workplace.seatPosition]
}

/** Находит группу аватара по id агента. */
const findAvatar = (
  renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>,
  agentId: string,
) =>
  renderer.scene.find(
    (node) =>
      node.props.name === 'ofis-3d-avatar' &&
      node.instance.userData[OFIS3D_AGENT_USER_DATA_KEY] === agentId,
  )

describe('Ofis3dSceneContent', () => {
  beforeEach(() => {
    pickFloor = null
    pickAgent = undefined
    openAgent = undefined
    controlsTargets.length = 0
  })

  it('добавляет ровный свет и фон сцены', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneContent agents={agents} office={office} zoom={zoom} />,
    )

    const lights = renderer.scene.findAll(
      (node) =>
        node.type === 'AmbientLight' || node.type === 'DirectionalLight',
    )

    expect(lights).toHaveLength(2)
  })

  it('ставит комнату, стол и аватар на каждое рабочее место', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneContent agents={agents} office={office} zoom={zoom} />,
    )

    expect(findAllByName(renderer, 'ofis-3d-room')).toHaveLength(1)
    expect(findAllByName(renderer, 'ofis-3d-desk')).toHaveLength(3)
    expect(findAllByName(renderer, 'ofis-3d-avatar')).toHaveLength(3)

    for (const workplace of office.workplaces) {
      expect(
        findAvatar(renderer, workplace.agentId)?.instance.position.toArray(),
      ).toEqual([...workplace.seatPosition])
    }
  })

  it('наводит орбиту камеры на точку взгляда комнаты', async () => {
    await ReactThreeTestRenderer.create(
      <Ofis3dSceneContent agents={agents} office={office} zoom={zoom} />,
    )

    expect(controlsTargets).toEqual([[...office.room.focus]])
  })

  it('передаёт наверх клик по аватару и двойной клик по нему', async () => {
    const onSelectAgent = vi.fn()
    const onOpenAgent = vi.fn()

    await ReactThreeTestRenderer.create(
      <Ofis3dSceneContent
        agents={agents}
        office={office}
        zoom={zoom}
        onSelectAgent={onSelectAgent}
        onOpenAgent={onOpenAgent}
      />,
    )

    act(() => {
      pickAgent?.('b')
      openAgent?.('c')
    })

    expect(onSelectAgent).toHaveBeenCalledWith('b')
    expect(onOpenAgent).toHaveBeenCalledWith('c')
  })

  it('без выбранного агента клик по полу не двигает никого и не ставит маркер', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneContent agents={agents} office={office} zoom={zoom} />,
    )

    await act(async () => {
      pickFloor?.([1, 0, 1])
    })

    expect(findAllByName(renderer, 'ofis-3d-target-marker')).toHaveLength(0)
    expect(findAvatar(renderer, 'b')?.instance.position.toArray()).toEqual([
      ...seatPositionOf(1),
    ])
  })

  it('ведёт выбранного агента к клику по полу, а дойдя — гасит маркер', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneContent
        agents={agents}
        office={office}
        zoom={zoom}
        selectedAgentId="b"
      />,
    )

    const marker = (): unknown =>
      findAllByName(renderer, 'ofis-3d-target-marker')

    expect(marker()).toHaveLength(0)

    await act(async () => {
      pickFloor?.([1, 0, 1])
    })

    expect(marker()).toHaveLength(1)
    expect(findAvatar(renderer, 'b')?.instance.position.toArray()).toEqual([
      ...seatPositionOf(1),
    ])

    await act(async () => {
      await renderer.advanceFrames(30, 0.1)
    })

    expect(findAvatar(renderer, 'b')?.instance.position.toArray()).toEqual([
      1, 0, 1,
    ])
    expect(findAvatar(renderer, 'a')?.instance.position.toArray()).toEqual([
      ...seatPositionOf(0),
    ])
    expect(findAvatar(renderer, 'c')?.instance.position.toArray()).toEqual([
      ...seatPositionOf(2),
    ])
    expect(marker()).toHaveLength(0)
  })

  it('подсвечивает кольцом только выбранного агента', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneContent
        agents={agents}
        office={office}
        zoom={zoom}
        selectedAgentId="b"
      />,
    )

    const rings = findAllByName(renderer, 'ofis-3d-selection-ring')

    expect(rings).toHaveLength(1)

    const selected = findAvatar(renderer, 'b')?.instance

    expect(
      selected?.children.some(
        (child) => child.name === 'ofis-3d-selection-ring',
      ),
    ).toBe(true)
  })
})
