import {
  notifyAgentListChanged,
  requestGraphql,
} from '@local-ai/plugin-contracts/front'

import type {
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
