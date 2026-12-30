import type { Meta, StoryObj } from '@storybook/react-vite'
import { Settings } from 'lucide-react'

import { DockButton } from '.'

const meta = {
  title: 'Компоненты/Док/Кнопка',
  component: DockButton,
  args: {
    icon: <Settings aria-hidden="true" />,
    label: 'Настройки',
  },
} satisfies Meta<typeof DockButton>

/** Кейс обычной кнопки дока без запущенного окна. */
export const Обычная: StoryObj<typeof meta> = {}

/** Кейс кнопки запущенного приложения. */
export const Запущенная: StoryObj<typeof meta> = {
  args: { running: true },
}

/** Кейс активного окна приложения. */
export const Активная: StoryObj<typeof meta> = {
  args: { active: true, running: true },
}

export default meta
