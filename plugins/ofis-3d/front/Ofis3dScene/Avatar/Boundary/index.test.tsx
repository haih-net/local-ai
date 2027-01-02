import ReactThreeTestRenderer from '@react-three/test-renderer'
import { vi } from 'vitest'

import { Ofis3dSceneAvatarBoundary } from '.'

/** Компонент, который падает при отрисовке: имитирует сбой загрузки GLB. */
const Broken = (): never => {
  throw new Error('GLB не загрузился')
}

describe('Ofis3dSceneAvatarBoundary', () => {
  it('показывает капсулу-заглушку, если модель аватара упала', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)

    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarBoundary height={1.35}>
        <Broken />
      </Ofis3dSceneAvatarBoundary>,
    )

    expect(
      renderer.scene.find(
        (node) => node.props.name === 'ofis-3d-avatar-fallback',
      ),
    ).toBeDefined()

    consoleError.mockRestore()
  })

  it('пропускает модель, когда она загрузилась без ошибок', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Ofis3dSceneAvatarBoundary height={1.35}>
        <mesh name="ofis-3d-avatar-model" />
      </Ofis3dSceneAvatarBoundary>,
    )

    expect(
      renderer.scene.find((node) => node.props.name === 'ofis-3d-avatar-model'),
    ).toBeDefined()
  })
})
