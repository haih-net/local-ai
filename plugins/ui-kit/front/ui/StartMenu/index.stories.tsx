import type { Meta, StoryObj } from '@storybook/react-vite'
import { Info, Settings } from 'lucide-react'
import type React from 'react'

import { StartMenu } from '.'
import type { StartMenuEntry } from './interfaces'

const entries: StartMenuEntry[] = [
  {
    id: 'about',
    label: 'О системе',
    description: 'Сведения о Local AI',
    icon: <Info />,
  },
  {
    id: 'settings',
    label: 'Настройки',
    description: 'Оформление и параметры системы',
    icon: <Settings />,
  },
]

/** Игнорирует действие меню в статической демонстрации. */
const ignoreMenuAction = (): void => undefined

/** Демонстрирует открытое меню «Пуск» в контексте рабочего стола. */
const MenuPreview: React.FC = () => (
  <div
    style={{
      position: 'relative',
      height: 440,
      overflow: 'hidden',
      borderRadius: 16,
      background: 'var(--local-ai-color-desktop)',
    }}
  >
    <StartMenu
      entries={entries}
      isOpen
      menuId="storybook-start-menu"
      onClose={ignoreMenuAction}
      onSelect={ignoreMenuAction}
      triggerId="storybook-start-trigger"
    />
  </div>
)

const meta = {
  title: 'Компоненты/Меню Пуск',
  component: MenuPreview,
} satisfies Meta<typeof MenuPreview>

/** Кейс открытого меню «Пуск» со списком системных приложений. */
export const Открытое: StoryObj<typeof meta> = {}

export default meta
