import type { Meta, StoryObj } from '@storybook/react-vite'

import { OFIS3D_MOCK_AGENTS, createOfis3dMockAgents } from '../mockAgents'
import { Ofis3dApp } from '.'

const meta = {
  title: 'Приложения/3D-офис',
  component: Ofis3dApp,
  args: {
    agents: OFIS3D_MOCK_AGENTS,
  },
  decorators: [
    (Story) => (
      <div style={{ height: '30rem', width: '46rem' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Ofis3dApp>

/**
 * Окно 3D-офиса: все агенты компании за своими столами с подписями имён.
 * Клик по аватару выбирает агента, клик по полу ведёт выбранного, двойной
 * клик открывает окно «ИИ-Агент» с этим агентом.
 */
export const ВсеАгенты: StoryObj<typeof meta> = {}

/**
 * Двадцать агентов: комната расширяется под число рабочих мест, камера
 * отъезжает, чтобы все аватары и подписи помещались в окно.
 */
export const ДвадцатьАгентов: StoryObj<typeof meta> = {
  args: {
    agents: createOfis3dMockAgents(20),
  },
}

/** Пустой офис: агентов в ядре нет — сцена показывает комнату без аватаров. */
export const Пусто: StoryObj<typeof meta> = {
  args: {
    agents: [],
  },
}

export default meta
