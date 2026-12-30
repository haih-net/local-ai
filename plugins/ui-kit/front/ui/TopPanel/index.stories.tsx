import type { Meta, StoryObj } from '@storybook/react-vite'
import { LayoutGrid } from 'lucide-react'
import type React from 'react'

import { TopPanelButton } from './Button'
import { TopPanel } from '.'

/** Показывает верхнюю панель с кнопкой «Пуск», строкой состояния и часами. */
const TopPanelPreview: React.FC<{ menuOpen?: boolean }> = ({
  menuOpen = false,
}) => (
  <div
    style={{
      display: 'grid',
      height: 120,
      alignContent: 'start',
      borderRadius: 12,
      overflow: 'hidden',
      background: 'var(--local-ai-color-desktop)',
    }}
  >
    <TopPanel
      start={
        <TopPanelButton
          active={menuOpen}
          icon={<LayoutGrid aria-hidden="true" />}
          label="Пуск"
        />
      }
      trailing={
        <>
          <span>Задач: 2</span>
          <span>12:30</span>
        </>
      }
    />
  </div>
)

const meta = {
  title: 'Компоненты/Верхняя панель',
  component: TopPanelPreview,
} satisfies Meta<typeof TopPanelPreview>

/** Кейс верхней панели с закрытым меню «Пуск». */
export const Обычная: StoryObj<typeof meta> = {}

/** Кейс верхней панели с открытым меню «Пуск». */
export const ОткрытоеМеню: StoryObj<typeof meta> = {
  args: { menuOpen: true },
}

export default meta
