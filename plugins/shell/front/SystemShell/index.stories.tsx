import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'

import type { SystemAppDefinition } from './interfaces'
import { SystemShell } from '.'

/** Показывает тестовое содержимое окна приложения. */
const StoryApp: React.FC = () => <p>Содержимое приложения</p>

/** Заменяет значок тестового приложения без подключения другого плагина. */
const StoryIcon: React.FC = () => <span aria-hidden="true">◆</span>

const apps: readonly SystemAppDefinition[] = [
  {
    id: 'story',
    sourcePluginId: 'story',
    title: 'Пример приложения',
    description: 'Приложение из независимого плагина',
    icon: StoryIcon,
    component: StoryApp,
  },
]

const meta = {
  title: 'Система/Рабочее пространство',
  component: SystemShell,
  args: { apps, reportPluginError: () => undefined },
} satisfies Meta<typeof SystemShell>

/** Кейс рабочего пространства с ярлыками, меню «Пуск» и панелью задач. */
export const РабочийСтол: StoryObj<typeof meta> = {}

export default meta
