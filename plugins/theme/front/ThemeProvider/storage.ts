import { isThemePreference } from './theme'
import type { ColorScheme, ThemePreference } from './interfaces'

/** Ключ сохранения выбранной темы в localStorage. */
export const THEME_STORAGE_KEY = 'local-ai-theme'

/** Медиазапрос системной тёмной темы. */
export const DARK_SCHEME_MEDIA_QUERY = '(prefers-color-scheme: dark)'

/** Читает сохранённый выбор темы и возвращает системный режим при ошибке. */
export const getStoredPreference = (): ThemePreference => {
  try {
    const storedPreference = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isThemePreference(storedPreference) ? storedPreference : 'system'
  } catch {
    return 'system'
  }
}

/** Определяет текущую системную цветовую схему. */
export const getSystemColorScheme = (): ColorScheme =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia(DARK_SCHEME_MEDIA_QUERY).matches
    ? 'dark'
    : 'light'
