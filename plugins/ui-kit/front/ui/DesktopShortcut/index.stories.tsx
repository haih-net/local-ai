import type { Meta, StoryObj } from '@storybook/react-vite'
import { Settings } from 'lucide-react'

import { DesktopShortcut } from '.'

const meta = {
  title: 'Компоненты/Ярлык рабочего стола',
  component: DesktopShortcut,
  args: {
    icon: <Settings />,
    label: 'Настройки',
    onOpen: () => undefined,
  },
} satisfies Meta<typeof DesktopShortcut>

/** Кейс ярлыка приложения на рабочем столе. */
export const Обычный: StoryObj<typeof meta> = {}

export default meta
