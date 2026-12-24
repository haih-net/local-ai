import { createContext } from 'react'

import type { AgentActivityContextValue } from './interfaces'

/** Контекст живого потока активности агентов, доступный приложениям плагина. */
export const AgentActivityContext = createContext<
  AgentActivityContextValue | undefined
>(undefined)
