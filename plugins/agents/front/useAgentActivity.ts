import { useContext } from 'react'

import { AgentActivityContext } from './ActivityProvider/context'
import type { AgentActivityContextValue } from './ActivityProvider/interfaces'

/** Возвращает живой снимок активности агентов из провайдера плагина. */
export const useAgentActivity = (): AgentActivityContextValue => {
  const value = useContext(AgentActivityContext)

  if (value === undefined) {
    throw new Error(
      'Хук useAgentActivity доступен только внутри AgentActivityProvider',
    )
  }

  return value
}
