import type { ReactNode } from 'react'

/** Итоговая цветовая схема интерфейса. */
export type ColorScheme = 'light' | 'dark'

/** Выбранный пользователем режим темы. */
export type ThemePreference = ColorScheme | 'system'

/** Полное описание темы интерфейса и её цветовых токенов. */
export interface ThemeDefinition {
  id: ColorScheme
  label: string
  colorScheme: ColorScheme
  colors: {
    surface: string
    surfaceMuted: string
    surfaceHover: string
    panel: string
    text: string
    textMuted: string
    border: string
    borderStrong: string
    accent: string
    accentHover: string
    accentText: string
    danger: string
    dangerHover: string
    taskbar: string
    taskbarText: string
    taskbarMuted: string
    taskbarHover: string
    taskbarActive: string
    taskbarBorder: string
    shadow: string
  }
}

/** Цветовые токены рабочего стола, не зависящие от темы. */
export interface DesktopPalette {
  background: string
  shade: string
  highlight: string
  glow: string
  text: string
}

/** Значение контекста выбранной и итоговой темы. */
export interface ThemeContextValue {
  preference: ThemePreference
  resolvedTheme: ThemeDefinition
  setPreference: (preference: ThemePreference) => void
  systemColorScheme: ColorScheme
}

/** Свойства провайдера темы. */
export interface ThemeProviderProps {
  children: ReactNode
}
