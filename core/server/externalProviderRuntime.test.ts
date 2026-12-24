// @vitest-environment node

import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import type { Knex } from 'knex'

import { createCoreServer } from './createCoreServer'
import { createDatabase } from './database'

/** Каталог установленных плагинов репозитория — в нём живёт worker provider-openai. */
const PLUGINS_ROOT = resolve(
  fileURLToPath(new URL('../../plugins', import.meta.url)),
)

interface GraphqlError {
  readonly message: string
  readonly extensions?: { readonly code?: string }
}

interface GraphqlResponse<T> {
  readonly data?: T
  readonly errors?: readonly GraphqlError[]
}

/** Создаёт отдельную SQLite-базу в памяти для изолированного теста. */
function createInMemoryDatabase(): Knex {
  vi.stubEnv('DATABASE_CLIENT', 'sqlite')
  vi.stubEnv('DATABASE_FILENAME', ':memory:')
  return createDatabase()
}

/** Выполняет запрос GraphQL и возвращает тело ответа вместе с ошибками. */
async function requestGraphql<T>(
  endpoint: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<GraphqlResponse<T>> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })

  return (await response.json()) as GraphqlResponse<T>
}

/** Запускает локальную HTTP-подмену OpenAI-совместимого провайдера. */
async function startFakeProvider(
  onRequest?: (headers: Readonly<Record<string, string | undefined>>) => void,
): Promise<{ readonly baseUrl: string; readonly close: () => Promise<void> }> {
  const server: Server = createServer(async (request, response) => {
    onRequest?.({
      authorization: request.headers.authorization,
    })
    for await (const chunk of request) {
      void chunk
    }
    response.writeHead(200, { 'content-type': 'text/event-stream' })
    response.end(
      [
        'data: {"choices":[{"delta":{"content":"Ответ"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":" модели"},"finish_reason":null}]}\n\n',
        'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
        'data: [DONE]\n\n',
      ].join(''),
    )
  })

  await new Promise<void>((resolveListen) =>
    server.listen(0, '127.0.0.1', resolveListen),
  )
  const address = server.address() as AddressInfo

  return {
    baseUrl: `http://127.0.0.1:${String(address.port)}/v1`,
    close: () =>
      new Promise<void>((resolveClose, rejectClose) => {
        server.closeAllConnections()
        server.close((error) =>
          error === undefined ? resolveClose() : rejectClose(error),
        )
      }),
  }
}

/** Ждёт, пока worker-плагин зарегистрирует адаптер внешнего провайдера. */
async function waitForProvider(
  endpoint: string,
  providerId: string,
): Promise<void> {
  const deadline = Date.now() + 15_000

  while (Date.now() < deadline) {
    const body = await requestGraphql<{
      readonly agentProviders: ReadonlyArray<{
        readonly id: string
        readonly available: boolean
        readonly capabilities: {
          readonly cancellation: boolean
          readonly toolCalls: boolean
          readonly continuation: boolean
        }
      }>
    }>(
      endpoint,
      '{ agentProviders { id available capabilities { cancellation toolCalls continuation } } }',
    )

    const provider = body.data?.agentProviders.find(
      (item) => item.id === providerId,
    )

    if (provider?.available === true) {
      return
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 50))
  }

  throw new Error(`Провайдер ${providerId} не стал доступен`)
}

describe('внешние провайдеры в общем runtime', () => {
  it('исполняет сообщение внешнего провайдера через общий runtime и общие возможности', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-test-key')
    const database = createInMemoryDatabase()
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: PLUGINS_ROOT,
      watchPlugins: false,
      rootDirectory: resolve(PLUGINS_ROOT, '..'),
      database,
    })

    const endpoint = `${server.url}/api/graphql`
    let authorization: string | undefined
    const provider = await startFakeProvider((headers) => {
      authorization = headers.authorization
    })

    try {
      await waitForProvider(endpoint, 'openrouter')

      const providers = await requestGraphql<{
        readonly agentProviders: ReadonlyArray<{
          readonly id: string
          readonly available: boolean
          readonly capabilities: {
            readonly cancellation: boolean
            readonly toolCalls: boolean
            readonly continuation: boolean
            readonly approvals: boolean
            readonly userInput: boolean
          }
        }>
      }>(
        endpoint,
        '{ agentProviders { id available capabilities { cancellation toolCalls continuation approvals userInput } } }',
      )

      const openrouter = providers.data?.agentProviders.find(
        (item) => item.id === 'openrouter',
      )

      expect(openrouter).toMatchObject({
        available: true,
        capabilities: {
          cancellation: true,
          toolCalls: false,
          continuation: false,
          approvals: false,
          userInput: false,
        },
      })

      const reply = await requestGraphql<{
        readonly sendAgentMessage: {
          readonly content: string
          readonly providerId: string
        }
      }>(
        endpoint,
        `mutation($providerId: String!, $message: String!, $config: JSON) {
          sendAgentMessage(providerId: $providerId, message: $message, config: $config) {
            content providerId
          }
        }`,
        {
          providerId: 'openrouter',
          message: 'Привет',
          config: { model: 'test-model', baseUrl: provider.baseUrl },
        },
      )

      expect(reply.errors).toBeUndefined()
      expect(reply.data?.sendAgentMessage).toMatchObject({
        content: 'Ответ модели',
        providerId: 'openrouter',
      })
      expect(authorization).toBe('Bearer sk-test-key')
    } finally {
      await provider.close()
      await server.close()
      vi.unstubAllEnvs()
    }
  }, 30_000)

  it('отклоняет секретное поле в конфигурации сообщения и не раскрывает ключ', async () => {
    const database = createInMemoryDatabase()
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: PLUGINS_ROOT,
      watchPlugins: false,
      rootDirectory: resolve(PLUGINS_ROOT, '..'),
      database,
    })

    const endpoint = `${server.url}/api/graphql`
    const provider = await startFakeProvider()

    try {
      await waitForProvider(endpoint, 'openrouter')

      const reply = await requestGraphql<{
        readonly sendAgentMessage: { readonly content: string }
      }>(
        endpoint,
        `mutation($providerId: String!, $message: String!, $config: JSON) {
          sendAgentMessage(providerId: $providerId, message: $message, config: $config) {
            content
          }
        }`,
        {
          providerId: 'openrouter',
          message: 'Привет',
          config: {
            model: 'test-model',
            baseUrl: provider.baseUrl,
            apiKey: 'sk-secret-value',
          },
        },
      )

      expect(reply.errors?.[0]).toMatchObject({
        extensions: { code: 'validation' },
      })
      expect(reply.errors?.[0]?.message).toContain('apiKey')
      expect(JSON.stringify(reply)).not.toContain('sk-secret-value')
    } finally {
      await provider.close()
      await server.close()
      vi.unstubAllEnvs()
    }
  }, 30_000)
})
