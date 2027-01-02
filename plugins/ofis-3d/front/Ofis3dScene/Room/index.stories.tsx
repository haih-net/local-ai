import type { Meta, StoryObj } from '@storybook/react-vite'
import { Canvas } from '@react-three/fiber'

import { OFIS3D_PALETTE } from '../../palette'
import { Ofis3dSceneRoom } from '.'

const meta = {
  title: 'Компоненты/3D-офис/Комната',
  component: Ofis3dSceneRoom,
} satisfies Meta<typeof Ofis3dSceneRoom>

/** Комната 7×5 тайлов с двумя стенами в изометрической ортокамере. */
export const Комната: StoryObj<typeof meta> = {
  render: (args) => (
    <div style={{ height: '24rem', background: OFIS3D_PALETTE.background }}>
      <Canvas
        camera={{ position: [12, 12, 12], zoom: 64 }}
        orthographic
        frameloop="demand"
      >
        <color attach="background" args={[OFIS3D_PALETTE.background]} />
        <ambientLight intensity={2.4} />
        <directionalLight intensity={1.1} position={[6, 10, 6]} />
        <Ofis3dSceneRoom {...args} />
      </Canvas>
    </div>
  ),
}

export default meta
