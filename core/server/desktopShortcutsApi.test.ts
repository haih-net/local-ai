// @vitest-environment node

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Knex } from 'knex'

import { createCoreServer } from './createCoreServer'
import { createDatabase } from './database'

interface GraphqlBody<T> {
  readonly data?: T
  readonly errors?: readonly {
    readonly message: string
    readonly extensions?: { readonly code?: string }
  }[]
}

/** Отправляет GraphQL-запрос и возвращает тело вместе с ошибками. */
async function requestGraphql<T>(
  endpoint: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<GraphqlBody<T>> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })

  return (await response.json()) as GraphqlBody<T>
}

/** Возвращает данные GraphQL-запроса или роняет тест. */
async function queryGraphql<T>(
  endpoint: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const body = await requestGraphql<T>(endpoint, query, variables)
  if (body.errors !== undefined || body.data === undefined) {
    throw new Error(body.errors?.[0]?.message ?? 'GraphQL не вернул data')
  }
  return body.data
}

/** Создаёт отдельную SQLite-базу в памяти для изолированного теста. */
function createInMemoryDatabase(): Knex {
  vi.stubEnv('DATABASE_CLIENT', 'sqlite')
  vi.stubEnv('DATABASE_FILENAME', ':memory:')
  return createDatabase()
}

interface ShortcutView {
  readonly id: string
  readonly title: string
  readonly icon: string
  readonly targetKind: string
  readonly targetId: string
  readonly order: number
}

const SHORTCUT_FIELDS =
  'id title icon targetKind targetId order createdAt updatedAt'

describe('GraphQL ярлыков рабочего стола', () => {
  it('создаёт, меняет и удаляет ярлыки, чистит ярлыки удалённого агента', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-shortcuts-api-'))
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: join(root, 'plugins'),
      watchPlugins: false,
      rootDirectory: root,
      database: createInMemoryDatabase(),
    })

    const endpoint = `${server.url}/api/graphql`

    try {
      expect(
        await queryGraphql<{ desktopShortcuts: ShortcutView[] }>(
          endpoint,
          `{ desktopShortcuts { ${SHORTCUT_FIELDS} } }`,
        ),
      ).toEqual({ desktopShortcuts: [] })

      const appShortcut = await queryGraphql<{
        desktopShortcuts?: never
        createDesktopShortcut: ShortcutView
      }>(
        endpoint,
        `mutation {
          createDesktopShortcut(
            title: "Настройки"
            icon: "settings"
            targetKind: "app"
            targetId: "settings"
          ) { ${SHORTCUT_FIELDS} }
        }`,
      )

      expect(appShortcut.createDesktopShortcut).toMatchObject({
        title: 'Настройки',
        icon: 'settings',
        targetKind: 'app',
        targetId: 'settings',
        order: 0,
      })

      const configuration = await queryGraphql<{
        createAgentConfig: { id: string }
      }>(
        endpoint,
        'mutation { createAgentConfig(name: "Основная конфигурация") { id } }',
      )

      const agent = await queryGraphql<{
        createAgent: { id: string }
      }>(
        endpoint,
        `mutation($configId: String!) {
          createAgent(name: "Писатель", configId: $configId) { id }
        }`,
        { configId: configuration.createAgentConfig.id },
      )

      const agentShortcut = await queryGraphql<{
        createDesktopShortcut: ShortcutView
      }>(
        endpoint,
        `mutation($agentId: String!) {
          createDesktopShortcut(
            title: "Писатель"
            icon: "bot"
            targetKind: "agent"
            targetId: $agentId
          ) { ${SHORTCUT_FIELDS} }
        }`,
        { agentId: agent.createAgent.id },
      )

      expect(agentShortcut.createDesktopShortcut).toMatchObject({
        targetKind: 'agent',
        targetId: agent.createAgent.id,
        order: 1,
      })

      const updated = await queryGraphql<{
        updateDesktopShortcut: ShortcutView
      }>(
        endpoint,
        `mutation($id: String!) {
          updateDesktopShortcut(id: $id, title: "Рабочий стол", order: 3) { ${SHORTCUT_FIELDS} }
        }`,
        { id: appShortcut.createDesktopShortcut.id },
      )

      expect(updated.updateDesktopShortcut).toMatchObject({
        title: 'Рабочий стол',
        order: 3,
      })

      const listed = await queryGraphql<{
        desktopShortcuts: ShortcutView[]
      }>(endpoint, `{ desktopShortcuts { ${SHORTCUT_FIELDS} } }`)

      expect(listed.desktopShortcuts.map((item) => item.targetKind)).toEqual([
        'agent',
        'app',
      ])

      const missingAgent = await requestGraphql(
        endpoint,
        `mutation {
          createDesktopShortcut(
            title: "Нет"
            icon: "bot"
            targetKind: "agent"
            targetId: "missing"
          ) { id }
        }`,
      )

      expect(missingAgent.errors?.[0]?.extensions?.code).toBe(
        'agent_not_configured',
      )

      await queryGraphql(
        endpoint,
        'mutation($id: String!) { deleteAgent(id: $id) }',
        { id: agent.createAgent.id },
      )
      const afterAgentDelete = await queryGraphql<{
        desktopShortcuts: ShortcutView[]
      }>(endpoint, `{ desktopShortcuts { ${SHORTCUT_FIELDS} } }`)

      expect(afterAgentDelete.desktopShortcuts).toEqual([
        expect.objectContaining({ targetKind: 'app' }),
      ])

      await queryGraphql(
        endpoint,
        'mutation($id: String!) { deleteDesktopShortcut(id: $id) }',
        { id: appShortcut.createDesktopShortcut.id },
      )
      const afterDelete = await queryGraphql<{
        desktopShortcuts: ShortcutView[]
      }>(endpoint, `{ desktopShortcuts { ${SHORTCUT_FIELDS} } }`)

      expect(afterDelete.desktopShortcuts).toEqual([])

      const missingShortcut = await requestGraphql(
        endpoint,
        'mutation { deleteDesktopShortcut(id: "missing") }',
      )

      expect(missingShortcut.errors?.[0]?.extensions?.code).toBe(
        'shortcut_not_found',
      )
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })
})
