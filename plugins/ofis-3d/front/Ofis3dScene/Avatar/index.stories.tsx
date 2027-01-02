import { Canvas } from '@react-three/fiber'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Suspense } from 'react'

import { OFIS3D_MOCK_AVATAR_URL } from '../../mockAvatar'
import { OFIS3D_PALETTE } from '../../palette'
import { Ofis3dSceneAvatar } from '.'

const meta = {
  title: 'Компоненты/3D-офис/Аватар',
  component: Ofis3dSceneAvatar,
  args: {
    agentId: 'developer',
    name: 'Фронтенд-программист',
    avatarUrl: OFIS3D_MOCK_AVATAR_URL,
    height: 1.35,
    position: [0, 0, 0],
    target: null,
  },
  decorators: [
    (Story) => (
      <div style={{ height: '20rem', background: OFIS3D_PALETTE.background }}>
        <Canvas
          camera={{ position: [4, 3, 4], zoom: 64 }}
          orthographic
          frameloop="demand"
        >
          <color attach="background" args={[OFIS3D_PALETTE.background]} />
          <ambientLight intensity={2.4} />
          <Suspense fallback={null}>
            <Story />
          </Suspense>
        </Canvas>
      </div>
    ),
  ],
} satisfies Meta<typeof Ofis3dSceneAvatar>

/**
 * Аватар в покое: GLB-модель со скелетом один раз вдыхает клипом `idle`
 * (2 с) и замирает — дальше кадры не запрашиваются. Над головой — подпись
 * имени агента.
 */
export const Покой: StoryObj<typeof meta> = {}

/**
 * Аватар идёт к точке: клип `walk` крутится, пока он не дойдёт до цели, и
 * ускорен под скорость движения, чтобы ноги не скользили; на приходе —
 * кроссфейд в `idle`.
 */
export const ИдётКТочке: StoryObj<typeof meta> = {
  args: {
    target: [1.5, 0, 1],
  },
}

/**
 * Выбранный аватар: под ногами зелёное кольцо подсветки, подпись имени
 * выделена акцентным фоном — видно, кем управляет клик по полу.
 */
export const Выбран: StoryObj<typeof meta> = {
  args: {
    selected: true,
  },
}

export default meta
