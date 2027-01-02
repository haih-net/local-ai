import type { Meta, StoryObj } from '@storybook/react-vite'

import { OFIS3D_MOCK_AGENTS, createOfis3dMockAgents } from '../mockAgents'
import { Ofis3dScene } from '.'

const meta = {
  title: 'Компоненты/3D-офис/Сцена',
  component: Ofis3dScene,
  args: {
    agents: OFIS3D_MOCK_AGENTS,
    selectedAgentId: null,
  },
  decorators: [
    (Story) => (
      <div style={{ height: '28rem', width: '46rem' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Ofis3dScene>

/**
 * Офис на четырёх агентов: комната 7×5 тайлов, у каждого свой стол, аватар
 * и подпись имени. Клик по аватару выбирает его, клик по полу ведёт
 * выбранного, двойной клик открывает диалог; перетаскивание вращает камеру,
 * колесо приближает.
 */
export const Сцена: StoryObj<typeof meta> = {}

/** Выбранный агент: зелёное кольцо под ногами и выделенная подпись имени. */
export const ВыбранАгент: StoryObj<typeof meta> = {
  args: {
    selectedAgentId: 'cto',
  },
}

/**
 * Двадцать агентов на сцене: комната расширяется до 10×8 тайлов, у каждого
 * постоянное место, камера сама отъезжает, чтобы все помещались в окно.
 * Используется для замера плавности и памяти.
 */
export const ДвадцатьАгентов: StoryObj<typeof meta> = {
  args: {
    agents: createOfis3dMockAgents(20),
  },
}

export default meta
