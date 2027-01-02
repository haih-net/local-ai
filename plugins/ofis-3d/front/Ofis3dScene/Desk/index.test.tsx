import ReactThreeTestRenderer from '@react-three/test-renderer'

import { Ofis3dSceneDesk } from '.'

describe('Ofis3dSceneDesk', () => {
  it('ставит стол в заданную точку и собирает столешницу с четырьмя ножками', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneDesk position={[1, 0, -2]} size={[0.62, 0.46, 0.42]} />,
    )

    const desk = renderer.scene.find(
      (node) => node.props.name === 'ofis-3d-desk',
    )

    const legs = renderer.scene.findAll((node) =>
      String(node.props.name).startsWith('ofis-3d-desk-leg:'),
    )

    expect(desk?.instance.position.toArray()).toEqual([1, 0, -2])
    expect(
      renderer.scene.find((node) => node.props.name === 'ofis-3d-desk-top'),
    ).toBeDefined()
    expect(legs).toHaveLength(4)
  })

  it('держит столешницу над полом, а ножки — от пола до столешницы', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneDesk position={[0, 0, 0]} size={[0.62, 0.46, 0.42]} />,
    )

    const top = renderer.scene.find(
      (node) => node.props.name === 'ofis-3d-desk-top',
    )

    const leg = renderer.scene.find(
      (node) => node.props.name === 'ofis-3d-desk-leg:north-west',
    )

    expect(top?.instance.position.y).toBeCloseTo(0.46 - 0.0368)
    expect(leg?.instance.position.y).toBeCloseTo((0.46 - 0.0736) / 2)
  })
})
