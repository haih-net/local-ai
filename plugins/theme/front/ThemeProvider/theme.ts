import type { CSSProperties } from 'react'

import type {
  ColorScheme,
  DesktopPalette,
  ThemeDefinition,
  ThemePreference,
} from './interfaces'

/** Цветовая палитра рабочего стола Local AI. */
export const desktopPalette: DesktopPalette = {
  background: '#542249',
  shade: '#2c001e',
  highlight: '#77216f',
  glow: '#e95420',
  text: '#ffffff',
}

/** Светлая тема интерфейса. */
export const lightTheme: ThemeDefinition = {
  id: 'light',
  label: 'Светлая',
  colorScheme: 'light',
  colors: {
    surface: '#fffdfc',
    surfaceMuted: '#f5f1f4',
    surfaceHover: '#eee7ed',
    panel: 'rgba(255, 253, 252, 0.94)',
    text: '#33202f',
    textMuted: '#685b66',
    border: 'rgba(48, 28, 43, 0.14)',
    borderStrong: 'rgba(48, 28, 43, 0.26)',
    accent: '#c7461c',
    accentHover: '#ad3813',
    accentText: '#ffffff',
    danger: '#b72e3f',
    dangerHover: '#982334',
    taskbar: 'rgba(44, 0, 30, 0.94)',
    taskbarText: '#ffffff',
    taskbarMuted: '#d4c7d1',
    taskbarHover: 'rgba(255, 255, 255, 0.1)',
    taskbarActive: 'rgba(255, 255, 255, 0.18)',
    taskbarBorder: 'rgba(255, 255, 255, 0.13)',
    shadow: 'rgba(44, 0, 30, 0.24)',
  },
}

/** Тёмная тема интерфейса. */
export const darkTheme: ThemeDefinition = {
  id: 'dark',
  label: 'Тёмная',
  colorScheme: 'dark',
  colors: {
    surface: '#211a24',
    surfaceMuted: '#2b222e',
    surfaceHover: '#3a2e3e',
    panel: 'rgba(30, 23, 32, 0.94)',
    text: '#fbf7fa',
    textMuted: '#c9becb',
    border: 'rgba(251, 247, 250, 0.14)',
    borderStrong: 'rgba(251, 247, 250, 0.27)',
    accent: '#e95420',
    accentHover: '#f47443',
    accentText: '#ffffff',
    danger: '#e64d58',
    dangerHover: '#f46670',
    taskbar: 'rgba(27, 20, 29, 0.92)',
    taskbarText: '#ffffff',
    taskbarMuted: '#c9becb',
    taskbarHover: 'rgba(255, 255, 255, 0.1)',
    taskbarActive: 'rgba(255, 255, 255, 0.18)',
    taskbarBorder: 'rgba(255, 255, 255, 0.13)',
    shadow: 'rgba(9, 3, 13, 0.52)',
  },
}

/** Темы интерфейса по итоговой цветовой схеме. */
export const themes: Record<ColorScheme, ThemeDefinition> = {
  dark: darkTheme,
  light: lightTheme,
}

/** Проверяет, является ли значение допустимым выбором темы. */
export const isThemePreference = (value: unknown): value is ThemePreference =>
  value === 'system' || value === 'light' || value === 'dark'

/** Преобразует описание темы в CSS-переменные корневого элемента. */
export const createThemeStyle = (theme: ThemeDefinition): CSSProperties =>
  ({
    '--local-ai-color-desktop': desktopPalette.background,
    '--local-ai-color-desktop-shade': desktopPalette.shade,
    '--local-ai-color-desktop-highlight': desktopPalette.highlight,
    '--local-ai-color-desktop-glow': desktopPalette.glow,
    '--local-ai-color-desktop-text': desktopPalette.text,
    '--local-ai-color-surface': theme.colors.surface,
    '--local-ai-color-surface-muted': theme.colors.surfaceMuted,
    '--local-ai-color-surface-hover': theme.colors.surfaceHover,
    '--local-ai-color-panel': theme.colors.panel,
    '--local-ai-color-text': theme.colors.text,
    '--local-ai-color-text-muted': theme.colors.textMuted,
    '--local-ai-color-border': theme.colors.border,
    '--local-ai-color-border-strong': theme.colors.borderStrong,
    '--local-ai-color-accent': theme.colors.accent,
    '--local-ai-color-accent-hover': theme.colors.accentHover,
    '--local-ai-color-accent-text': theme.colors.accentText,
    '--local-ai-color-danger': theme.colors.danger,
    '--local-ai-color-danger-hover': theme.colors.dangerHover,
    '--local-ai-color-taskbar': theme.colors.taskbar,
    '--local-ai-color-taskbar-text': theme.colors.taskbarText,
    '--local-ai-color-taskbar-muted': theme.colors.taskbarMuted,
    '--local-ai-color-taskbar-hover': theme.colors.taskbarHover,
    '--local-ai-color-taskbar-active': theme.colors.taskbarActive,
    '--local-ai-color-taskbar-border': theme.colors.taskbarBorder,
    '--local-ai-shadow-color': theme.colors.shadow,
    '--local-ai-font-sans':
      '"Ubuntu", "Ubuntu Sans", system-ui, -apple-system, sans-serif',
    '--local-ai-font-mono':
      '"Cascadia Code", "SFMono-Regular", Consolas, monospace',
    '--local-ai-radius-small': '0.4rem',
    '--local-ai-radius-medium': '0.65rem',
    '--local-ai-radius-large': '0.9rem',
    '--local-ai-shadow-control': '0 2px 7px var(--local-ai-shadow-color)',
    '--local-ai-shadow-panel': '0 18px 50px var(--local-ai-shadow-color)',
    '--local-ai-shadow-window': '0 24px 70px var(--local-ai-shadow-color)',
  }) as CSSProperties
