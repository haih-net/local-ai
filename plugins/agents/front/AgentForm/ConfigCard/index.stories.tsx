import type { Meta, StoryObj } from '@storybook/react-vite'

import type { AgentConfiguration } from '../../api/contracts'
import { AgentFormConfigCard } from '.'

const config: AgentConfiguration = {
  id: 'config-main',
  name: 'Основная конфигурация',
  folder: '.codex',
  configText: 'model = "gpt-5"\nmodel_provider = "polza"\n',
  config: { model: 'gpt-5', model_provider: 'polza' },
  issues: [],
  filePath: 'C:\\work\\local-ai\\.codex\\config.toml',
  createdAt: '2026-12-26T10:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
}

const localConfig: AgentConfiguration = {
  id: 'config-local',
  name: 'Локальная конфигурация',
  folder: null,
  configText: '',
  config: {},
  issues: [],
  filePath: 'C:\\work\\local-ai\\storage\\configs\\local\\config.toml',
  createdAt: '2026-12-27T10:00:00.000Z',
  updatedAt: '2026-12-27T10:00:00.000Z',
}

const meta = {
  title: 'Агенты/Форма агента/Карточка конфигурации',
  component: AgentFormConfigCard,
  args: {
    configuration: config,
    selected: false,
    onSelect: () => undefined,
  },
} satisfies Meta<typeof AgentFormConfigCard>

export default meta

type Story = StoryObj<typeof meta>

/** Обычная карточка конфигурации в списке выбора. */
export const ВыбранаНеЭта: Story = {}

/** Карточка выбранной конфигурации. */
export const Выбрана: Story = {
  args: { selected: true },
}

/** Карточка локальной конфигурации без провайдера и модели. */
export const Локальная: Story = {
  args: { configuration: localConfig },
}
