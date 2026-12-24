import { useContext } from 'react'

import { ThemeContext } from './ThemeProvider/context'
import type { ThemeContextValue } from './ThemeProvider/interfaces'

/** Возвращает текущую тему и способ её изменения внутри ThemeProvider. */
export const useTheme = (): ThemeContextValue => {
  const context = useContext(ThemeContext)

  if (!context) {
    throw new Error('useTheme должен использоваться внутри ThemeProvider')
  }

  return context
}
