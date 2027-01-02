import { Canvas } from '@react-three/fiber'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { OFIS3D_PALETTE } from '../../palette'
import { Ofis3dSceneDesk } from '.'

const meta = {
  title: 'Компоненты/3D-офис/Стол',
  component: Ofis3dSceneDesk,
  args: {
    position: [0, 0, 0],
    size: [0.62, 0.46, 0.42],
  },
  decorators: [
    (Story) => (
      <div style={{ height: '14rem', background: OFIS3D_PALETTE.background }}>
        <Canvas
          camera={{ position: [3, 3, 3], zoom: 140 }}
          orthographic
          frameloop="demand"
        >
          <color attach="background" args={[OFIS3D_PALETTE.background]} />
          <ambientLight intensity={2.4} />
          <directionalLight intensity={1.1} position={[6, 10, 6]} />
          <Story />
        </Canvas>
      </div>
    ),
  ],
} satisfies Meta<typeof Ofis3dSceneDesk>

/** Рабочий стол агента: столешница на четырёх ножках на тайле комнаты. */
export const Стол: StoryObj<typeof meta> = {}

export default meta
