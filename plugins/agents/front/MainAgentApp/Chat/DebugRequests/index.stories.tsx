import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'
import { useState } from 'react'

import { MainAgentAppChatDebugRequests } from '.'

const meta = {
  title: 'Агенты/ИИ-Агент/Отладка запросов',
  component: MainAgentAppChatDebugRequests,
  args: {
    enabled: false,
    onToggle: () => undefined,
  },
} satisfies Meta<typeof MainAgentAppChatDebugRequests>

/** Обёртка для интерактивного сценария переключения и открытия подсказки. */
const DebugRequestsPlayground: React.FC = () => {
  const [enabled, setEnabled] = useState(false)

  return (
    <MainAgentAppChatDebugRequests enabled={enabled} onToggle={setEnabled} />
  )
}

/** Флажок выключен; рядом — иконка-вопросик с пояснением. */
export const Выключено: StoryObj<typeof meta> = {}

/** Флажок включён: запись полных запросов действует на ходы, пока галочка включена. */
export const Включено: StoryObj<typeof meta> = {
  args: { enabled: true },
}

/** Сценарий переключения локального флажка и открытия подсказки по клику на вопросик. */
export const ПереключениеИПодсказка: StoryObj<typeof meta> = {
  render: () => <DebugRequestsPlayground />,
}

export default meta
