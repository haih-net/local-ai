import type React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { ThemeContext } from './context'
import { ThemeProviderStyled } from './index.styles'
import { createThemeStyle, isThemePreference, themes } from './theme'
import {
  DARK_SCHEME_MEDIA_QUERY,
  getStoredPreference,
  getSystemColorScheme,
  THEME_STORAGE_KEY,
} from './storage'
import type {
  ColorScheme,
  ThemeContextValue,
  ThemePreference,
  ThemeProviderProps,
} from './interfaces'

/** Предоставляет дочерним компонентам выбранную тему и применяет её CSS-переменные. */
export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const [preference, setPreferenceState] = useState(getStoredPreference)
  const [systemColorScheme, setSystemColorScheme] =
    useState<ColorScheme>(getSystemColorScheme)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return
    }

    const mediaQuery = window.matchMedia(DARK_SCHEME_MEDIA_QUERY)

    /** Обновляет цветовую схему после изменения системной настройки. */
    const updateSystemColorScheme = (): void => {
      setSystemColorScheme(mediaQuery.matches ? 'dark' : 'light')
    }

    updateSystemColorScheme()
    mediaQuery.addEventListener('change', updateSystemColorScheme)

    return () =>
      mediaQuery.removeEventListener('change', updateSystemColorScheme)
  }, [])

  useEffect(() => {
    /** Синхронизирует тему этого окна с изменением localStorage в другой вкладке. */
    const handleStorage = (event: StorageEvent): void => {
      if (event.key !== THEME_STORAGE_KEY) {
        return
      }

      setPreferenceState(
        isThemePreference(event.newValue) ? event.newValue : 'system',
      )
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  /** Применяет выбранную тему и сохраняет её для следующих запусков. */
  const setPreference = useCallback((nextPreference: ThemePreference): void => {
    setPreferenceState(nextPreference)

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextPreference)
    } catch {
      return
    }
  }, [])

  const resolvedTheme =
    themes[preference === 'system' ? systemColorScheme : preference]

  useEffect(() => {
    const previousColorScheme = document.documentElement.style.colorScheme
    document.documentElement.style.colorScheme = resolvedTheme.colorScheme

    return () => {
      document.documentElement.style.colorScheme = previousColorScheme
    }
  }, [resolvedTheme.colorScheme])

  const contextValue = useMemo<ThemeContextValue>(
    () => ({ preference, resolvedTheme, setPreference, systemColorScheme }),
    [preference, resolvedTheme, setPreference, systemColorScheme],
  )

  return (
    <ThemeContext.Provider value={contextValue}>
      <ThemeProviderStyled
        data-color-scheme={resolvedTheme.colorScheme}
        data-theme={resolvedTheme.id}
        data-theme-preference={preference}
        style={{
          ...createThemeStyle(resolvedTheme),
          colorScheme: resolvedTheme.colorScheme,
        }}
      >
        {children}
      </ThemeProviderStyled>
    </ThemeContext.Provider>
  )
}
