import type { AgentConfigDocument } from './api/contracts'

/** Возвращает краткую подпись провайдера и модели конфигурации. */
export function describeConfigSummary(config: AgentConfigDocument): string {
  const provider = config.model_provider
  const model = config.model
  const providerText =
    typeof provider === 'string' && provider.length > 0
      ? `Провайдер: ${provider}`
      : 'Провайдер не задан'

  const modelText =
    typeof model === 'string' && model.length > 0
      ? `Модель: ${model}`
      : 'Модель не задана'

  return `${providerText} · ${modelText}`
}
