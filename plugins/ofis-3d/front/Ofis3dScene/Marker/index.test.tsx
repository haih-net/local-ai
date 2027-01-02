import ReactThreeTestRenderer from '@react-three/test-renderer'
import type { Mesh } from 'three'

import { OFIS3D_PALETTE } from '../../palette'
import { Ofis3dSceneMarker } from '.'

/** Достаёт радиусы кольца из параметров его геометрии. */
const readRingRadii = (
  ring: Mesh | undefined,
): Record<string, number> | undefined =>
  (ring?.geometry as { parameters?: Record<string, number> } | undefined)
    ?.parameters

describe('Ofis3dSceneMarker', () => {
  it('кладёт кольцо маркера на пол в центр выбранного тайла', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneMarker position={[1, 0, -1]} tileSize={1} />,
    )

    const marker = renderer.scene.find(
      (node) => node.props.name === 'ofis-3d-target-marker',
    )

    expect(marker?.instance.position.toArray()).toEqual([1, 0.02, -1])
    expect(marker?.instance.rotation.x).toBeCloseTo(-Math.PI / 2)
  })

  it('рисует кольцо радиусом в доли тайла', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneMarker position={[0, 0, 0]} tileSize={2} />,
    )

    const ring = renderer.scene.find(
      (node) => node.props.name === 'ofis-3d-target-marker-ring',
    )?.instance as Mesh | undefined

    expect(readRingRadii(ring)).toMatchObject({
      innerRadius: 0.44,
      outerRadius: 0.64,
    })
  })

  it('умеет рисовать кольцо другого цвета и радиуса — подсветку выбранного', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneMarker
        color={OFIS3D_PALETTE.selection}
        innerRatio={0.4}
        outerRatio={0.52}
        name="ofis-3d-selection-ring"
        position={[0, 0, 0]}
        tileSize={1}
      />,
    )

    const group = renderer.scene.find(
      (node) => node.props.name === 'ofis-3d-selection-ring',
    )

    const ring = renderer.scene.find(
      (node) => node.props.name === 'ofis-3d-selection-ring-ring',
    )?.instance as Mesh | undefined

    const material = ring?.material as {
      color?: { getHexString: () => string }
    }

    expect(group).toBeDefined()
    expect(readRingRadii(ring)).toMatchObject({
      innerRadius: 0.4,
      outerRadius: 0.52,
    })
    expect(material.color?.getHexString()).toBe('2f9e44')
  })
})
