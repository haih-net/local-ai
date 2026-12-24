import { requestGraphql } from '@local-ai/plugin-contracts/front'

import type { AgentProviderModelCatalog } from './contracts'

const PROVIDER_MODELS_QUERY = `query ProviderModels($baseUrl: String!, $envKey: String) {
  providerModels(baseUrl: $baseUrl, envKey: $envKey) {
    models { id name contextLength }
    error
  }
}`

interface ProviderModelsResponse {
  readonly providerModels: {
    readonly models: readonly {
      readonly id: string
      readonly name: string
      readonly contextLength: number | null
    }[]
    readonly error: string | null
  }
}

/** Загружает доступные модели OpenAI-совместимого провайдера. */
export async function fetchProviderModels(
  input: { readonly baseUrl: string; readonly envKey?: string },
  signal?: AbortSignal,
): Promise<AgentProviderModelCatalog> {
  const data = await requestGraphql<ProviderModelsResponse>(
    PROVIDER_MODELS_QUERY,
    {
      baseUrl: input.baseUrl,
      ...(input.envKey === undefined ? {} : { envKey: input.envKey }),
    },
    signal,
  )

  return {
    models: data.providerModels.models.map((model) => ({
      id: model.id,
      name: model.name,
      ...(model.contextLength === null
        ? {}
        : { contextLength: model.contextLength }),
    })),
    ...(data.providerModels.error === null
      ? {}
      : { error: data.providerModels.error }),
  }
}
