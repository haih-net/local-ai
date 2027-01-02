import { Canvas } from '@react-three/fiber'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { OFIS3D_PALETTE } from '../../palette'
import { Ofis3dSceneMarker } from '.'

const meta = {
  title: 'Компоненты/3D-офис/Маркер',
  component: Ofis3dSceneMarker,
  args: {
    position: [0, 0, 0],
    tileSize: 1,
  },
  decorators: [
    (Story) => (
      <div style={{ height: '14rem', background: OFIS3D_PALETTE.background }}>
        <Canvas
          camera={{ position: [4, 4, 4], zoom: 110 }}
          orthographic
          frameloop="demand"
        >
          <color attach="background" args={[OFIS3D_PALETTE.background]} />
          <Story />
        </Canvas>
      </div>
    ),
  ],
} satisfies Meta<typeof Ofis3dSceneMarker>

/** Оранжевое кольцо цели: сюда идёт выбранный аватар после клика по полу. */
export const ЦельДвижения: StoryObj<typeof meta> = {}

/** Зелёное кольцо подсветки: показывается под ногами выбранного аватара. */
export const ПодсветкаВыбранного: StoryObj<typeof meta> = {
  args: {
    name: 'ofis-3d-selection-ring',
    color: OFIS3D_PALETTE.selection,
    innerRatio: 0.4,
    outerRatio: 0.52,
  },
}

export default meta
