import type { Meta, StoryObj } from '@storybook/react-vite'
import { Bot, Info, Settings } from 'lucide-react'
import type React from 'react'

import type { SystemAppDefinition } from './interfaces'
import { SystemShell } from '.'

/** Показывает тестовое содержимое окна приложения. */
const StoryApp: React.FC = () => <p>Содержимое приложения</p>

const apps: readonly SystemAppDefinition[] = [
  {
    id: 'agents',
    sourcePluginId: 'story',
    title: 'Агенты',
    description: 'Приложение из независимого плагина',
    icon: Bot,
    component: StoryApp,
  },
  {
    id: 'settings',
    sourcePluginId: 'story',
    title: 'Настройки',
    description: 'Настройки оформления',
    icon: Settings,
    component: StoryApp,
  },
  {
    id: 'about',
    sourcePluginId: 'story',
    title: 'О системе',
    description: 'Сведения о системе',
    icon: Info,
    component: StoryApp,
    order: Number.MAX_SAFE_INTEGER,
  },
]

const meta = {
  title: 'Система/Рабочее пространство',
  component: SystemShell,
  args: { apps, reportPluginError: () => undefined },
} satisfies Meta<typeof SystemShell>

/** Кейс рабочего стола с верхней панелью, доком слева и меню «Пуск». */
export const РабочийСтол: StoryObj<typeof meta> = {}

export default meta
