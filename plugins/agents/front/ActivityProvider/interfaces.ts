import type { ReactNode } from 'react'

import type { AgentActivityConnectionStatus } from '../api/activitySocket'
import type { AgentTaskView } from '../api/contracts'
import type { ActivityRequest } from '../activity/interfaces'

/** Значение контекста живого потока активности агентов. */
export interface AgentActivityContextValue {
  readonly requests: readonly ActivityRequest[]
  readonly connectionStatus: AgentActivityConnectionStatus
  /** Применяет авторитетный снимок задачи runtime после действия пользователя. */
  readonly applyTaskSnapshot: (task: AgentTaskView) => void
  /** Ошибка восстановления сохранённых задач, если она не удалась. */
  readonly hydrationError?: string
}

/** Свойства провайдера живого потока активности агентов. */
export interface AgentActivityProviderProps {
  readonly children: ReactNode
}
