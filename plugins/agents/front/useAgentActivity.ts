import { useContext } from 'react'

import { AgentActivityActionsContext } from './ActivityProvider/actionsContext'
import { AgentActivityContext } from './ActivityProvider/context'
import type {
  AgentActivityActionsValue,
  AgentActivityContextValue,
} from './ActivityProvider/interfaces'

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

/**
 * Возвращает действия над активностью агентов без подписки на её снимок.
 * Подходит карточкам и формам: они перерисовываются по своим пропсам, а не
 * на каждый ивент живого потока.
 */
export const useAgentActivityActions = (): AgentActivityActionsValue => {
  const value = useContext(AgentActivityActionsContext)

  if (value === undefined) {
    throw new Error(
      'Хук useAgentActivityActions доступен только внутри AgentActivityProvider',
    )
  }

  return value
}
