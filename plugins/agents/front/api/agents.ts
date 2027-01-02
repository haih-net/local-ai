import {
  notifyAgentListChanged,
  requestGraphql,
} from '@local-ai/plugin-contracts/front'

import type {
  AgentDialog,
  AgentDialogMessageRole,
  AgentDialogPage,
  AgentDialogSort,
  AgentDialogSummary,
  AgentInferenceRequest,
  AgentSummary,
  CreateAgentInput,
  UpdateAgentInput,
} from './contracts'

const AGENT_FIELDS = `
  id
  name
  configId
  configName
  settings
  createdAt
  updatedAt
`

const AGENTS_QUERY = `query Agents {
  agents { ${AGENT_FIELDS} }
}`

const CREATE_AGENT_MUTATION = `mutation CreateAgent(
  $name: String!
  $configId: String!
  $settings: JSON
) {
  createAgent(
    name: $name
    configId: $configId
    settings: $settings
  ) {
    ${AGENT_FIELDS}
  }
}`

const UPDATE_AGENT_MUTATION = `mutation UpdateAgent(
  $id: String!
  $name: String
  $configId: String
  $settings: JSON
) {
  updateAgent(
    id: $id
    name: $name
    configId: $configId
    settings: $settings
  ) {
    ${AGENT_FIELDS}
  }
}`

const DELETE_AGENT_MUTATION = `mutation DeleteAgent($id: String!) {
  deleteAgent(id: $id)
}`

/** Размер страницы списка тредов, который фронт всегда передаёт явно. */
export const AGENT_DIALOGS_PAGE_LIMIT = 50

const AGENT_DIALOG_FIELDS = `
  id
  agentId
  title
  preview
  createdAt
  updatedAt
  tokensUsed
`

const AGENT_DIALOGS_QUERY = `query AgentDialogs(
  $agentId: String
  $sort: AgentDialogSortInput!
  $limit: Int
  $offset: Int
) {
  agentDialogs(
    agentId: $agentId
    sort: $sort
    limit: $limit
    offset: $offset
  ) {
    ${AGENT_DIALOG_FIELDS}
  }
}`

const AGENT_DIALOG_QUERY = `query AgentDialog(
  $agentId: String!
  $dialogId: String!
  $limit: Int
) {
  agentDialog(agentId: $agentId, dialogId: $dialogId, limit: $limit) {
    ${AGENT_DIALOG_FIELDS}
    warning
    messages {
      role
      text
      createdAt
    }
  }
}`

const AGENT_DIALOG_INFERENCE_REQUESTS_QUERY = `query AgentDialogInferenceRequests(
  $agentId: String!
  $dialogId: String!
  $limit: Int
) {
  agentDialogInferenceRequests(
    agentId: $agentId
    dialogId: $dialogId
    limit: $limit
  ) {
    id
    traceId
    createdAt
    body
    turnId
    attempt
  }
}`

/** Загружает всех настроенных агентов из ядра. */
export async function fetchAgents(
  signal?: AbortSignal,
): Promise<readonly AgentSummary[]> {
  const data = await requestGraphql<{
    readonly agents: readonly AgentSummary[]
  }>(AGENTS_QUERY, {}, signal)

  return data.agents
}

/** Создаёт агента на основе выбранной конфигурации. */
export async function createAgent(
  input: CreateAgentInput,
): Promise<AgentSummary> {
  const data = await requestGraphql<{
    readonly createAgent: AgentSummary
  }>(CREATE_AGENT_MUTATION, {
    name: input.name,
    configId: input.configId,
    ...(input.settings === undefined ? {} : { settings: input.settings }),
  })

  notifyAgentListChanged()
  return data.createAgent
}

/** Сохраняет имя или выбранную конфигурацию существующего агента. */
export async function updateAgent(
  id: string,
  input: UpdateAgentInput,
): Promise<AgentSummary> {
  const data = await requestGraphql<{
    readonly updateAgent: AgentSummary
  }>(UPDATE_AGENT_MUTATION, {
    id,
    ...(input.name === undefined ? {} : { name: input.name }),
    ...(input.configId === undefined ? {} : { configId: input.configId }),
    ...(input.settings === undefined ? {} : { settings: input.settings }),
  })

  notifyAgentListChanged()
  return data.updateAgent
}

/** Удаляет агента и уведомляет окна об изменении списка. */
export async function deleteAgent(id: string): Promise<void> {
  await requestGraphql<{ readonly deleteAgent: boolean }>(
    DELETE_AGENT_MUTATION,
    { id },
  )
  notifyAgentListChanged()
}

/** Читает роль автора сообщения из ответа GraphQL. */
function readMessageRole(role: string): AgentDialogMessageRole {
  return role === 'assistant' ? 'assistant' : 'user'
}

/**
 * Собирает переменные запроса тредов: не пускает запрос без явной сортировки,
 * всегда передаёт `limit` и `offset`, а `agentId` — только когда задан фильтр.
 */
function buildDialogsVariables(
  agentId: string | undefined,
  sort: AgentDialogSort,
  page: AgentDialogPage,
): Readonly<Record<string, unknown>> {
  const field: string | undefined = sort?.field
  const direction: string | undefined = sort?.direction

  if (field === undefined || direction === undefined) {
    throw new Error('Запрос agentDialogs требует явную сортировку тредов')
  }

  return {
    ...(agentId === undefined ? {} : { agentId }),
    sort: { field, direction },
    limit: page.limit,
    offset: page.offset,
  }
}

/**
 * Загружает страницу тредов в порядке явно переданной сортировки: без `agentId` —
 * общую ленту всех агентов, с `agentId` — только треды выбранного агента.
 */
export async function fetchAgentDialogs(
  agentId: string | undefined,
  sort: AgentDialogSort,
  page: AgentDialogPage,
  signal?: AbortSignal,
): Promise<readonly AgentDialogSummary[]> {
  const data = await requestGraphql<{
    readonly agentDialogs: readonly AgentDialogSummary[]
  }>(AGENT_DIALOGS_QUERY, buildDialogsVariables(agentId, sort, page), signal)

  return data.agentDialogs
}

/** Загружает диалог агента вместе с историей сообщений. */
export async function fetchAgentDialog(
  agentId: string,
  dialogId: string,
  limit?: number,
  signal?: AbortSignal,
): Promise<AgentDialog> {
  const data = await requestGraphql<{
    readonly agentDialog: AgentDialog | null
  }>(
    AGENT_DIALOG_QUERY,
    {
      agentId,
      dialogId,
      ...(limit === undefined ? {} : { limit }),
    },
    signal,
  )

  if (data.agentDialog === null) {
    throw new Error(`Диалог ${dialogId} не найден`)
  }

  return {
    ...data.agentDialog,
    messages: data.agentDialog.messages.map((message) => ({
      ...message,
      role: readMessageRole(message.role),
    })),
  }
}

/** Загружает полные тела запросов диалога, ушедших к модели. */
export async function fetchAgentDialogInferenceRequests(
  agentId: string,
  dialogId: string,
  limit?: number,
  signal?: AbortSignal,
): Promise<readonly AgentInferenceRequest[]> {
  const data = await requestGraphql<{
    readonly agentDialogInferenceRequests: readonly AgentInferenceRequest[]
  }>(
    AGENT_DIALOG_INFERENCE_REQUESTS_QUERY,
    {
      agentId,
      dialogId,
      ...(limit === undefined ? {} : { limit }),
    },
    signal,
  )

  return data.agentDialogInferenceRequests.map((request) => ({
    ...request,
    turnId: request.turnId ?? null,
    attempt: request.attempt ?? 1,
  }))
}
