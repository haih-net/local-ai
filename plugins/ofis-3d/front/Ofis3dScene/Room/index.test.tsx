import ReactThreeTestRenderer from '@react-three/test-renderer'

import { DEFAULT_OFIS3D_ROOM_LAYOUT } from '../../layout/createRoomLayout'
import { Ofis3dSceneRoom } from '.'

describe('Ofis3dSceneRoom', () => {
  it('рисует основание, все тайлы пола и две стены комнаты', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Ofis3dSceneRoom />)

    const meshes = renderer.scene.findAllByType('Mesh')
    const names = meshes.map((mesh) => String(mesh.props.name))

    expect(names).toContain('ofis-3d-plinth')
    expect(names).toContain('ofis-3d-wall:north')
    expect(names).toContain('ofis-3d-wall:west')
    expect(
      names.filter((name) => name.startsWith('ofis-3d-tile:')),
    ).toHaveLength(DEFAULT_OFIS3D_ROOM_LAYOUT.tiles.length)
  })

  it('ставит центральный тайл в начало координат комнаты', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Ofis3dSceneRoom />)

    const centerTile = renderer.scene
      .findAllByType('Mesh')
      .find((mesh) => mesh.props.name === 'ofis-3d-tile:3:2')

    expect(centerTile).toBeDefined()
    expect(centerTile?.instance.position.toArray()).toEqual([0, -0.07, 0])
  })
})
