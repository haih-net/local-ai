import type { Meta, StoryObj } from '@storybook/react-vite'
import { Info, LayoutGrid, Settings } from 'lucide-react'
import type React from 'react'

import { Taskbar } from '.'
import { TaskbarButton } from './Button'

/** Демонстрирует панель задач с меню «Пуск» и запущенными приложениями. */
const TaskbarPreview: React.FC<{ startOpen?: boolean }> = ({
  startOpen = false,
}) => (
  <div
    style={{
      position: 'relative',
      display: 'flex',
      height: 260,
      alignItems: 'flex-end',
      overflow: 'hidden',
      borderRadius: 16,
      background: 'var(--local-ai-color-desktop)',
    }}
  >
    <Taskbar
      start={
        <TaskbarButton
          active={startOpen}
          emphasis="start"
          icon={<LayoutGrid />}
          label="Пуск"
        />
      }
      trailing={<span>12:30</span>}
    >
      <TaskbarButton active icon={<Info />} label="О системе" />
      <TaskbarButton icon={<Settings />} label="Настройки" minimized />
    </Taskbar>
  </div>
)

const meta = {
  title: 'Компоненты/Панель задач',
  component: TaskbarPreview,
} satisfies Meta<typeof TaskbarPreview>

/** Кейс панели задач с активным и свёрнутым приложениями. */
export const Обычная: StoryObj<typeof meta> = {}

/** Кейс панели задач с открытым меню «Пуск». */
export const ОткрытоеМенюПуск: StoryObj<typeof meta> = {
  args: { startOpen: true },
}

export default meta
