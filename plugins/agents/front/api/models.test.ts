import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchProviderModels } from './models'

describe('fetchProviderModels', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('нормализует nullable-поля ответа GraphQL', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: {
              providerModels: {
                models: [
                  {
                    id: 'deepseek/deepseek-v4.1-flash-1214',
                    name: 'DeepSeek V4.1 Flash',
                    contextLength: null,
                  },
                ],
                error: null,
              },
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    )

    vi.stubGlobal('fetch', fetchMock)

    await expect(
      fetchProviderModels({
        baseUrl: 'https://polza.ai/api/v1/',
        envKey: 'POLZA_API_KEY',
      }),
    ).resolves.toEqual({
      models: [
        {
          id: 'deepseek/deepseek-v4.1-flash-1214',
          name: 'DeepSeek V4.1 Flash',
        },
      ],
    })
  })

  it('сохраняет ошибку каталога и длину контекста модели', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              data: {
                providerModels: {
                  models: [
                    {
                      id: 'model-1',
                      name: 'Модель 1',
                      contextLength: 128000,
                    },
                  ],
                  error: 'Провайдер вернул HTTP 401',
                },
              },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
      ),
    )

    await expect(
      fetchProviderModels({ baseUrl: 'https://example.test/v1' }),
    ).resolves.toEqual({
      models: [
        {
          id: 'model-1',
          name: 'Модель 1',
          contextLength: 128000,
        },
      ],
      error: 'Провайдер вернул HTTP 401',
    })
  })
})
