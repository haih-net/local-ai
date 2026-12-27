import type { Meta, StoryObj } from '@storybook/react-vite'

import type { AgentSummary } from '../../../api/contracts'
import { MainAgentAppChatAgentMenu } from '.'

const agent: AgentSummary = {
  id: 'agent-main',
  name: 'Первый агент',
  configId: 'config-main',
  configName: 'Основная конфигурация',
  settings: {},
  createdAt: '2026-12-26T10:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
}

const meta = {
  title: 'Агенты/ИИ-Агент/Меню агента',
  component: MainAgentAppChatAgentMenu,
  args: { agent },
} satisfies Meta<typeof MainAgentAppChatAgentMenu>

/** Кнопка меню в шапке диалога; клик раскрывает имя, конфигурацию и id агента. */
export const МенюАгента: StoryObj<typeof meta> = {}

export default meta
