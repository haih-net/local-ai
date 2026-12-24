import {
  notifyAgentConfigListChanged,
  notifyAgentListChanged,
  requestGraphql,
} from '@local-ai/plugin-contracts/front'

import type {
  AgentConfigDraft,
  AgentConfigSchema,
  AgentConfiguration,
  CreateAgentConfigInput,
  UpdateAgentConfigInput,
} from './contracts'

const CONFIGURATION_FIELDS = `
  id
  name
  folder
  configText
  config
  issues
  filePath
  createdAt
  updatedAt
`

const AGENT_CONFIGS_QUERY = `query AgentConfigs {
  agentConfigs { ${CONFIGURATION_FIELDS} }
}`

const AGENT_CONFIG_QUERY = `query AgentConfig($id: String!) {
  agentConfig(id: $id) { ${CONFIGURATION_FIELDS} }
}`

const AGENT_CONFIG_SCHEMA_QUERY = `query AgentConfigSchema {
  agentConfigSchema
}`

const AGENT_SETTINGS_SCHEMA_QUERY = `query AgentSettingsSchema {
  agentSettingsSchema
}`

const AGENT_CONFIG_DRAFT_QUERY = `query AgentConfigDraft($folder: String) {
  agentConfigDraft(folder: $folder) {
    exists
    configText
    config
    issues
  }
}`

const CREATE_AGENT_CONFIG_MUTATION = `mutation CreateAgentConfig(
  $name: String!
  $folder: String
  $config: JSON
  $configText: String
) {
  createAgentConfig(name: $name, folder: $folder, config: $config, configText: $configText) {
    ${CONFIGURATION_FIELDS}
  }
}`

const UPDATE_AGENT_CONFIG_MUTATION = `mutation UpdateAgentConfig(
  $id: String!
  $name: String
  $config: JSON
  $configText: String
) {
  updateAgentConfig(id: $id, name: $name, config: $config, configText: $configText) {
    ${CONFIGURATION_FIELDS}
  }
}`

const DELETE_AGENT_CONFIG_MUTATION = `mutation DeleteAgentConfig($id: String!) {
  deleteAgentConfig(id: $id)
}`

/** Уведомляет окна об изменении конфигураций и связанных с ними агентов. */
function notifyConfigChanged(): void {
  notifyAgentConfigListChanged()
  notifyAgentListChanged()
}

/** Загружает все переиспользуемые конфигурации Codex. */
export async function fetchAgentConfigs(
  signal?: AbortSignal,
): Promise<readonly AgentConfiguration[]> {
  const data = await requestGraphql<{
    readonly agentConfigs: readonly AgentConfiguration[]
  }>(AGENT_CONFIGS_QUERY, {}, signal)

  return data.agentConfigs
}

/** Загружает одну конфигурацию по идентификатору. */
export async function fetchAgentConfig(
  id: string,
  signal?: AbortSignal,
): Promise<AgentConfiguration | null> {
  const data = await requestGraphql<{
    readonly agentConfig: AgentConfiguration | null
  }>(AGENT_CONFIG_QUERY, { id }, signal)

  return data.agentConfig
}

/** Загружает описание полей формы настроек Codex. */
export async function fetchAgentConfigSchema(
  signal?: AbortSignal,
): Promise<AgentConfigSchema> {
  const data = await requestGraphql<{
    readonly agentConfigSchema: AgentConfigSchema
  }>(AGENT_CONFIG_SCHEMA_QUERY, {}, signal)

  return data.agentConfigSchema
}

/** Загружает описание полей индивидуальных настроек агента. */
export async function fetchAgentSettingsSchema(
  signal?: AbortSignal,
): Promise<AgentConfigSchema> {
  const data = await requestGraphql<{
    readonly agentSettingsSchema: AgentConfigSchema
  }>(AGENT_SETTINGS_SCHEMA_QUERY, {}, signal)

  return data.agentSettingsSchema
}

/** Возвращает рабочий шаблон или валидный config.toml глобальной конфигурации. */
export async function fetchAgentConfigDraft(
  folder?: string,
  signal?: AbortSignal,
): Promise<AgentConfigDraft> {
  const data = await requestGraphql<{
    readonly agentConfigDraft: AgentConfigDraft
  }>(AGENT_CONFIG_DRAFT_QUERY, { folder: folder ?? null }, signal)

  return data.agentConfigDraft
}

/** Создаёт переиспользуемую конфигурацию Codex. */
export async function createAgentConfig(
  input: CreateAgentConfigInput,
): Promise<AgentConfiguration> {
  const data = await requestGraphql<{
    readonly createAgentConfig: AgentConfiguration
  }>(CREATE_AGENT_CONFIG_MUTATION, {
    name: input.name,
    ...(input.folder === undefined ? {} : { folder: input.folder }),
    ...(input.config === undefined ? {} : { config: input.config }),
    ...(input.configText === undefined ? {} : { configText: input.configText }),
  })

  notifyConfigChanged()
  return data.createAgentConfig
}

/** Сохраняет имя и содержимое конфигурации Codex. */
export async function updateAgentConfig(
  id: string,
  input: UpdateAgentConfigInput,
): Promise<AgentConfiguration> {
  const data = await requestGraphql<{
    readonly updateAgentConfig: AgentConfiguration
  }>(UPDATE_AGENT_CONFIG_MUTATION, {
    id,
    ...(input.name === undefined ? {} : { name: input.name }),
    ...(input.config === undefined ? {} : { config: input.config }),
    ...(input.configText === undefined ? {} : { configText: input.configText }),
  })

  notifyConfigChanged()
  return data.updateAgentConfig
}

/** Удаляет неиспользуемую конфигурацию Codex. */
export async function deleteAgentConfig(id: string): Promise<void> {
  await requestGraphql<{ readonly deleteAgentConfig: boolean }>(
    DELETE_AGENT_CONFIG_MUTATION,
    { id },
  )
  notifyConfigChanged()
}
