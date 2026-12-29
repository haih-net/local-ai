import { GLOBAL_CONFIG_FOLDER } from '../configFolder'
import { createAgent } from './agents'
import {
  createAgentConfig,
  fetchAgentConfigDraft,
  fetchAgentConfigs,
} from './agentConfigs'
import type {
  AgentConfigDocument,
  AgentSummary,
  AgentConfiguration,
} from './contracts'

const DEFAULT_CONFIG_NAME = 'Основная конфигурация'
const DEFAULT_AGENT_NAME = 'ИИ-Агент'

/** Создаёт агента с готовой рабочей конфигурацией за одно действие. */
export async function createDefaultAgent(
  settings: AgentConfigDocument = {},
): Promise<AgentSummary> {
  const configurations = await fetchAgentConfigs()

  let configuration: AgentConfiguration | undefined =
    configurations.find((item) => item.folder === GLOBAL_CONFIG_FOLDER) ??
    configurations.find((item) => item.name === DEFAULT_CONFIG_NAME)

  if (configuration === undefined) {
    const draft = await fetchAgentConfigDraft(GLOBAL_CONFIG_FOLDER)
    configuration = await createAgentConfig({
      name: DEFAULT_CONFIG_NAME,
      folder: GLOBAL_CONFIG_FOLDER,
      configText: draft.configText,
    })
  }

  return createAgent({
    name: DEFAULT_AGENT_NAME,
    configId: configuration.id,
    ...(Object.keys(settings).length === 0 ? {} : { settings }),
  })
}
