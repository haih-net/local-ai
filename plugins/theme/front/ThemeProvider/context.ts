import { createContext } from 'react'

import type { ThemeContextValue } from './interfaces'

/** Контекст выбранной и итоговой темы для дочерних компонентов. */
export const ThemeContext = createContext<ThemeContextValue | null>(null)
