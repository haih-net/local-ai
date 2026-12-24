import type { AgentProviderDefinition } from './contracts'

const openAiCapabilities = {
  continuation: false,
  cancellation: true,
  toolCalls: false,
  approvals: false,
  userInput: false,
} as const

const compatibleProviderFields = [
  {
    name: 'baseUrl',
    label: 'Базовый URL API',
    type: 'text',
    required: false,
    secret: false,
  },
  {
    name: 'apiKey',
    label: 'API-ключ',
    type: 'password',
    required: false,
    secret: true,
  },
  {
    name: 'model',
    label: 'Модель',
    type: 'text',
    required: true,
    secret: false,
  },
] as const

/** Предустановки внешних провайдеров для общего изолированного адаптера. */
export const externalProviderPresets: readonly AgentProviderDefinition[] = [
  {
    id: 'openrouter',
    title: 'OpenRouter',
    description: 'OpenAI-совместимый шлюз OpenRouter',
    adapterId: 'openai-compatible',
    capabilities: openAiCapabilities,
    configFields: compatibleProviderFields,
  },
  {
    id: 'polza-ai',
    title: 'Polza.ai',
    description: 'OpenAI-совместимый шлюз Polza.ai',
    adapterId: 'openai-compatible',
    capabilities: openAiCapabilities,
    configFields: compatibleProviderFields,
  },
  {
    id: 'lm-studio',
    title: 'LM Studio',
    description: 'Локальный OpenAI-совместимый сервер LM Studio',
    adapterId: 'openai-compatible',
    capabilities: openAiCapabilities,
    configFields: compatibleProviderFields,
  },
  {
    id: 'ollama',
    title: 'Ollama',
    description: 'Локальный OpenAI-совместимый API Ollama',
    adapterId: 'openai-compatible',
    capabilities: openAiCapabilities,
    configFields: compatibleProviderFields,
  },
]

/** Возвращает каталог внешних OpenAI-совместимых провайдеров задачи 010. */
export function getProviderCatalog(): readonly AgentProviderDefinition[] {
  return externalProviderPresets
}
