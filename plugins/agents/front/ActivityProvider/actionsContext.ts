import { createContext } from 'react'

import type { AgentActivityActionsValue } from './interfaces'

/**
 * Контекст действий над живым потоком активности.
 * Отделён от снимка: действия не меняются на каждый ивент, поэтому карточки
 * запросов подписываются на них и не перерисовываются вместе с потоком.
 */
export const AgentActivityActionsContext = createContext<
  AgentActivityActionsValue | undefined
>(undefined)
