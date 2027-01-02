import { render } from '@testing-library/react'
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Scene,
} from 'three'
import { beforeEach, vi } from 'vitest'

import { OFIS3D_AGENT_USER_DATA_KEY } from '../../picking/agentPicking'
import { createRoomLayout } from '../../layout/createRoomLayout'
import { Ofis3dScenePointer } from '.'

const layout = createRoomLayout({ columns: 7, rows: 5, tileSize: 1 })

const domElement = document.createElement('div')

vi.spyOn(domElement, 'getBoundingClientRect').mockReturnValue({
  left: 0,
  top: 0,
  right: 100,
  bottom: 100,
  width: 100,
  height: 100,
  x: 0,
  y: 0,
  toJSON: () => ({}),
})

const camera = new OrthographicCamera(-5, 5, 5, -5, 0.1, 100)

camera.position.set(12, 12, 12)
camera.lookAt(0, 0, 0)
camera.updateMatrixWorld()

let scene = new Scene()

vi.mock('@react-three/fiber', () => ({
  useThree: <T,>(
    selector: (state: {
      camera: unknown
      gl: { domElement: HTMLElement }
      scene: Scene
    }) => T,
  ): T => selector({ camera, gl: { domElement }, scene }),
}))

/** Собирает сцену с одним аватаром в центре комнаты. */
const createSceneWithAvatar = (agentId: string): Scene => {
  const next = new Scene()
  const avatar = new Group()

  avatar.userData[OFIS3D_AGENT_USER_DATA_KEY] = agentId

  const body = new Mesh(new BoxGeometry(3, 3, 3), new MeshBasicMaterial())

  body.position.set(0, 1, 0)
  avatar.add(body)
  next.add(avatar)

  return next
}

/** Отправляет событие указателя на канвас сцены в заданной точке окна. */
const firePointer = (
  type: 'pointerdown' | 'pointerup',
  x: number,
  y: number,
  button = 0,
): void => {
  domElement.dispatchEvent(
    new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button }),
  )
}

/** Отправляет двойной клик по канвасу сцены. */
const fireDoubleClick = (x: number, y: number): void => {
  domElement.dispatchEvent(
    new MouseEvent('dblclick', {
      bubbles: true,
      clientX: x,
      clientY: y,
      button: 0,
    }),
  )
}

describe('Ofis3dScenePointer', () => {
  beforeEach(() => {
    scene = new Scene()
  })

  it('по клику мимо аватаров передаёт тайл пола', () => {
    const onPickFloor = vi.fn()
    const onPickAgent = vi.fn()

    render(
      <Ofis3dScenePointer
        layout={layout}
        onPickFloor={onPickFloor}
        onPickAgent={onPickAgent}
      />,
    )

    firePointer('pointerdown', 50, 50)
    firePointer('pointerup', 50, 50)

    expect(onPickFloor).toHaveBeenCalledWith([0, 0, 0])
    expect(onPickAgent).not.toHaveBeenCalled()
  })

  it('по клику на аватар выбирает его и не ставит точку пола', () => {
    scene = createSceneWithAvatar('agent-1')

    const onPickFloor = vi.fn()
    const onPickAgent = vi.fn()

    render(
      <Ofis3dScenePointer
        layout={layout}
        onPickFloor={onPickFloor}
        onPickAgent={onPickAgent}
      />,
    )

    firePointer('pointerdown', 50, 50)
    firePointer('pointerup', 50, 50)

    expect(onPickAgent).toHaveBeenCalledWith('agent-1')
    expect(onPickFloor).not.toHaveBeenCalled()
  })

  it('по двойному клику на аватар открывает диалог с ним', () => {
    scene = createSceneWithAvatar('agent-7')

    const onOpenAgent = vi.fn()

    render(
      <Ofis3dScenePointer
        layout={layout}
        onPickFloor={vi.fn()}
        onOpenAgent={onOpenAgent}
      />,
    )

    fireDoubleClick(50, 50)

    expect(onOpenAgent).toHaveBeenCalledWith('agent-7')
  })

  it('не реагирует на двойной клик мимо аватаров', () => {
    const onOpenAgent = vi.fn()

    render(
      <Ofis3dScenePointer
        layout={layout}
        onPickFloor={vi.fn()}
        onOpenAgent={onOpenAgent}
      />,
    )

    fireDoubleClick(50, 50)

    expect(onOpenAgent).not.toHaveBeenCalled()
  })

  it('не считает кликом перетаскивание мышью', () => {
    scene = createSceneWithAvatar('agent-1')

    const onPickAgent = vi.fn()
    const onPickFloor = vi.fn()

    render(
      <Ofis3dScenePointer
        layout={layout}
        onPickFloor={onPickFloor}
        onPickAgent={onPickAgent}
      />,
    )

    firePointer('pointerdown', 50, 50)
    firePointer('pointerup', 90, 50)

    expect(onPickAgent).not.toHaveBeenCalled()
    expect(onPickFloor).not.toHaveBeenCalled()
  })

  it('не реагирует на правую кнопку', () => {
    const onPickFloor = vi.fn()

    render(<Ofis3dScenePointer layout={layout} onPickFloor={onPickFloor} />)

    firePointer('pointerdown', 50, 50, 2)
    firePointer('pointerup', 50, 50, 2)

    expect(onPickFloor).not.toHaveBeenCalled()
  })

  it('снимает слушатели при размонтировании', () => {
    const onPickFloor = vi.fn()
    const { unmount } = render(
      <Ofis3dScenePointer layout={layout} onPickFloor={onPickFloor} />,
    )

    unmount()
    firePointer('pointerdown', 50, 50)
    firePointer('pointerup', 50, 50)

    expect(onPickFloor).not.toHaveBeenCalled()
  })
})
