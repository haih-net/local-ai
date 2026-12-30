import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'

import type { TaskManagerActivitySummary } from '../interfaces'
import { TaskManagerStatusView } from '.'

/** Ничего не делает при демонстрации представления в Storybook. */
const ignoreOpen = (): void => undefined

/** Показывает счётчики таск-менеджера на фоне тёмной верхней панели. */
const TaskManagerStatusViewPreview: React.FC<TaskManagerActivitySummary> = (
  summary,
) => (
  <div
    style={{
      padding: '0.35rem 0.6rem',
      background: 'var(--local-ai-color-taskbar)',
      color: 'var(--local-ai-color-taskbar-text)',
    }}
  >
    <TaskManagerStatusView onOpen={ignoreOpen} summary={summary} />
  </div>
)

const meta = {
  title: 'Агенты/Счётчики таск-менеджера',
  component: TaskManagerStatusViewPreview,
  args: {
    agents: [],
    totals: { requests: 0, contextTokens: 0, turns: 0, toolCalls: 0 },
  },
} satisfies Meta<typeof TaskManagerStatusViewPreview>

/** Кейс без активных задач: видны нулевые счётчики. */
export const Пусто: StoryObj<typeof meta> = {}

/** Кейс активных задач: два агента, контекст, ходы и вызовы инструментов. */
export const АктивныеЗадачи: StoryObj<typeof meta> = {
  args: {
    agents: [
      { agentId: 'agent-1', name: 'Основной агент', activeDialogs: 2 },
      { agentId: 'agent-2', name: 'Второй агент', activeDialogs: 1 },
    ],
    totals: {
      requests: 3,
      contextTokens: 27600,
      turns: 12,
      toolCalls: 34,
    },
  },
}

/** Кейс нескольких работающих агентов с большим суммарным контекстом. */
export const МногоАгентов: StoryObj<typeof meta> = {
  args: {
    agents: [
      { agentId: 'agent-1', name: 'Аналитик', activeDialogs: 1 },
      { agentId: 'agent-2', name: 'Backend', activeDialogs: 4 },
      { agentId: 'agent-3', name: 'Frontend', activeDialogs: 2 },
      { agentId: 'agent-4', name: 'Писатель', activeDialogs: 1 },
    ],
    totals: {
      requests: 8,
      contextTokens: 1220000,
      turns: 27,
      toolCalls: 96,
    },
  },
}

export default meta
