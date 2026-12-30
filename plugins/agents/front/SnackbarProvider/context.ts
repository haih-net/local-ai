import { createContext } from 'react'

import type { SnackbarContextValue } from './interfaces'

/** Контекст снекбара плагина агентов для показа уведомлений из приложений. */
export const SnackbarContext = createContext<SnackbarContextValue | undefined>(
  undefined,
)
