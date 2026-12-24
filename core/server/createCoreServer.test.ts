// @vitest-environment node

import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createClient } from 'graphql-ws'
import { WebSocket } from 'ws'

import type { Knex } from 'knex'

import { createCoreServer } from './createCoreServer'
import { createDatabase } from './database'

/** Создаёт отдельную SQLite-базу в памяти для изолированного теста. */
function createInMemoryDatabase(): Knex {
  vi.stubEnv('DATABASE_CLIENT', 'sqlite')
  vi.stubEnv('DATABASE_FILENAME', ':memory:')
  return createDatabase()
}

interface GraphqlResponse {
  readonly data?: {
    readonly callPlugin?: unknown
    readonly plugins?: ReadonlyArray<{ readonly status: string }>
  }
  readonly errors?: ReadonlyArray<{ readonly message: string }>
}

/** Выполняет GraphQL-операцию через единый HTTP-эндпоинт сервера. */
const queryGraphql = async (
  endpoint: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<GraphqlResponse> => {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })

  const body = (await response.json()) as GraphqlResponse

  if (!response.ok || body.errors !== undefined) {
    throw new Error(body.errors?.[0]?.message ?? `HTTP ${response.status}`)
  }

  return body
}

/** Ждёт, пока изолированный плагин активируется и появится готовым в GraphQL. */
const waitForReady = async (endpoint: string): Promise<void> => {
  const deadline = Date.now() + 5_000
  let lastStatus = 'плагины ещё не запрошены'

  while (Date.now() < deadline) {
    const response = await queryGraphql(endpoint, '{ plugins { status } }')
    lastStatus = JSON.stringify(response.data?.plugins ?? [])

    if (response.data?.plugins?.[0]?.status === 'READY') {
      return
    }

    await new Promise((resolve) => setTimeout(resolve, 25))
  }

  throw new Error(
    `Плагин не активировался до истечения ожидания: ${lastStatus}`,
  )
}

describe('createCoreServer', () => {
  it('обслуживает интерфейс и GraphQL через один HTTP-сервер', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-core-'))
    const staticRoot = join(root, 'static')
    await mkdir(staticRoot)
    await writeFile(join(staticRoot, 'index.html'), '<main>Local AI</main>')
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      frontend: 'static',
      staticRoot,
      rootDirectory: root,
      database: createInMemoryDatabase(),
    })

    try {
      const page = await fetch(server.url)
      expect(await page.text()).toContain('Local AI')

      const response = await queryGraphql(
        `${server.url}/api/graphql`,
        '{ plugins { status } }',
      )

      expect(response.data?.plugins).toEqual([])

      const legacyResponse = await fetch(`${server.url}/graphql`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: '{ plugins { status } }' }),
      })

      expect(legacyResponse.status).toBe(404)
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('обслуживает плагины через GraphQL HTTP и WebSocket', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-core-'))
    const pluginRoot = join(root, 'integration')
    await mkdir(pluginRoot)
    await writeFile(
      join(pluginRoot, 'plugin.json'),
      JSON.stringify({
        schemaVersion: 1,
        id: 'integration',
        name: 'Integration',
        version: '1.0.0',
        dependencies: [],
        server: './index.mjs',
      }),
    )
    await writeFile(
      join(pluginRoot, 'index.mjs'),
      `export default {
        id: 'integration',
        activate({ registerCommand }) {
          registerCommand('version', () => '1.0.0')
        },
      }`,
    )
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      rootDirectory: root,
      database: createInMemoryDatabase(),
    })

    const endpoint = `${server.url}/api/graphql`

    try {
      await waitForReady(endpoint)
      const response = await queryGraphql(
        endpoint,
        `mutation {
          callPlugin(pluginId: "integration", command: "version", input: {})
        }`,
      )

      expect(response.data?.callPlugin).toBe('1.0.0')

      const subscriptionEvent = new Promise<string>((resolve, reject) => {
        const client = createClient({
          url: server.websocketUrl,
          retryAttempts: 0,
        })

        const dispose = client.subscribe<{
          pluginStateChanged: { status: string }
        }>(
          { query: 'subscription { pluginStateChanged { status } }' },
          {
            next: (message) => {
              const status = message.data?.pluginStateChanged.status

              if (status !== undefined) {
                void dispose()
                void client.dispose()
                resolve(status)
              }
            },
            error: reject,
            complete: () => undefined,
          },
        )
      })

      await new Promise((resolve) => setTimeout(resolve, 50))
      const restart = queryGraphql(
        endpoint,
        `mutation {
          restartPlugin(pluginId: "integration") { status }
        }`,
      )

      await expect(subscriptionEvent).resolves.toBe('STOPPED')
      await expect(restart).resolves.toMatchObject({
        data: { restartPlugin: { status: 'READY' } },
      })
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('подключает Vite HMR к порту ядра и не конфликтует с WebSocket GraphQL', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-core-'))
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      frontend: 'vite',
      rootDirectory: root,
      database: createInMemoryDatabase(),
    })

    try {
      const clientSource = await (
        await fetch(`${server.url}/@vite/client`)
      ).text()

      const port = new URL(server.url).port
      const token = /const wsToken = "([^"]+)"/.exec(clientSource)?.[1]

      expect(clientSource).toContain(`const hmrPort = ${port};`)
      expect(token).toBeDefined()

      const socket = new WebSocket(
        `ws://127.0.0.1:${port}/?token=${token}`,
        'vite-hmr',
      )

      try {
        await new Promise<void>((resolve, reject) => {
          socket.once('open', () => resolve())
          socket.once('error', reject)
        })
        expect(socket.readyState).toBe(WebSocket.OPEN)
      } finally {
        socket.close()
      }
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })
})
