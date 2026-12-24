import type { AgentSummary } from '../api/contracts'

/** Справочник агентов для подписей карточек и создания задач. */
export interface AgentDirectory {
  readonly agents: readonly AgentSummary[]
  /** Ошибка загрузки справочника, если она произошла. */
  readonly error?: string
}

/** Данные формы создания сохраняемой задачи. */
export interface CreateAgentTaskFormInput {
  readonly providerId: string
  readonly prompt: string
  readonly title?: string
}

/** Свойства формы создания сохраняемой задачи. */
export interface TaskManagerNewTaskFormProps {
  readonly agents: readonly AgentSummary[]
  readonly error?: string
  readonly onCreate: (input: CreateAgentTaskFormInput) => Promise<void>
}
