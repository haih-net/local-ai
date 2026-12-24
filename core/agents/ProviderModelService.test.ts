import { describe, expect, it, vi } from 'vitest'

import {
  ProviderModelService,
  ProviderModelServiceError,
} from './ProviderModelService'

/** Создаёт ответ fetch с JSON-телом и заданным статусом. */
function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('ProviderModelService', () => {
  it('загружает только чат-модели, передаёт ключ и сортирует список', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        data: [
          { id: 'z/model', name: 'Zeta', type: 'chat', context_length: 128000 },
          { id: 'video/model', name: 'Video', type: 'video' },
          { id: 'a/model', name: 'Alpha', type: 'chat' },
        ],
      }),
    )

    const service = new ProviderModelService({
      fetchImpl,
      environment: { POLZA_API_KEY: 'secret-key' },
    })

    const catalog = await service.list({
      baseUrl: 'https://polza.ai/api/v1/',
      envKey: 'POLZA_API_KEY',
    })

    expect(catalog).toEqual({
      models: [
        { id: 'a/model', name: 'Alpha' },
        { id: 'z/model', name: 'Zeta', contextLength: 128000 },
      ],
    })
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://polza.ai/api/v1/models',
      expect.objectContaining({
        headers: expect.objectContaining({
          authorization: 'Bearer secret-key',
        }),
      }),
    )
  })

  it('кэширует успешный каталог между запросами', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        jsonResponse({ data: [{ id: 'model', type: 'chat' }] }),
      )

    const service = new ProviderModelService({
      fetchImpl,
      environment: {},
      now: () => 1_000,
    })

    await service.list({ baseUrl: 'http://localhost:1234/v1' })
    await service.list({ baseUrl: 'http://localhost:1234/v1/' })

    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('возвращает понятную ошибку провайдера без падения запроса', async () => {
    const service = new ProviderModelService({
      fetchImpl: vi
        .fn<typeof fetch>()
        .mockResolvedValue(jsonResponse({ error: 'bad key' }, 401)),
      environment: {},
    })

    const catalog = await service.list({
      baseUrl: 'https://polza.ai/api/v1',
      envKey: 'POLZA_API_KEY',
    })

    expect(catalog.models).toEqual([])
    expect(catalog.error).toContain('HTTP 401')
  })

  it('отклоняет некорректный базовый URL', async () => {
    const service = new ProviderModelService()

    await expect(
      service.list({ baseUrl: 'ftp://example.com' }),
    ).rejects.toBeInstanceOf(ProviderModelServiceError)
    await expect(service.list({ baseUrl: '' })).rejects.toBeInstanceOf(
      ProviderModelServiceError,
    )
  })
})
