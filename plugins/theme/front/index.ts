import { Settings } from 'lucide-react'

import type { FrontPlugin } from '@local-ai/plugin-contracts/front'
import { SettingsApp } from './SettingsApp'
import { ThemeProvider } from './ThemeProvider'

/** Регистрирует провайдер темы и приложение её настройки. */
const activateTheme = ({
  registerRootProvider,
  registerSystemApp,
}: Parameters<FrontPlugin['activate']>[0]): void => {
  registerRootProvider(ThemeProvider)
  registerSystemApp({
    id: 'settings',
    title: 'Настройки',
    description: 'Оформление и параметры системы',
    icon: Settings,
    component: SettingsApp,
  })
}

/** Плагин, владеющий контекстом темы и зависящими от него интерфейсами. */
export const themePlugin: FrontPlugin = {
  id: 'theme',
  activate: activateTheme,
}

export { SettingsApp } from './SettingsApp'
export { ThemeProvider } from './ThemeProvider'
export { useTheme } from './useTheme'

export default themePlugin
