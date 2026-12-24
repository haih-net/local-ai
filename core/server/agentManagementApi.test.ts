// @vitest-environment node

import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Knex } from 'knex'

import { createCoreServer } from './createCoreServer'
import { createDatabase } from './database'

interface GraphqlError {
  readonly message: string
  readonly extensions?: { readonly code?: string }
}

interface GraphqlBody<T> {
  readonly data?: T
  readonly errors?: readonly GraphqlError[]
}

/** Отправляет GraphQL-запрос и возвращает тело как есть, включая ошибки. */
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

/** Возвращает данные GraphQL-запроса или роняет тест с текстом ошибки. */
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

/** Проверяет существование пути на диске. */
async function exists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

interface AgentView {
  readonly id: string
  readonly name: string
  readonly configId: string
  readonly configName: string
  readonly configFolder: string | null
  readonly settings: Record<string, unknown>
}

interface ConfigView {
  readonly id: string
  readonly name: string
  readonly folder: string | null
  readonly configText: string
  readonly config: Record<string, unknown>
  readonly issues: readonly string[]
  readonly filePath: string
}

const AGENT_FIELDS = `
  id name configId configName configFolder settings createdAt updatedAt
`

const CONFIG_FIELDS = `
  id name folder configText config issues filePath createdAt updatedAt
`

const LOCAL_CONFIG_TEXT = `model = "gpt-5.1"
model_provider = "local"

[model_providers.local]
name = "Локальный провайдер"
base_url = "http://localhost:1234/v1"
`

describe('GraphQL управления агентами', () => {
  it('разделяет конфигурации и агентов, позволяя нескольким агентам работать с одной конфигурацией', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-management-'))
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: join(root, 'plugins'),
      watchPlugins: false,
      rootDirectory: root,
      database: createInMemoryDatabase(),
    })

    const endpoint = `${server.url}/api/graphql`

    try {
      const empty = await queryGraphql<{
        readonly agents: readonly AgentView[]
        readonly agentConfigs: readonly ConfigView[]
      }>(
        endpoint,
        `{ agents { ${AGENT_FIELDS} } agentConfigs { ${CONFIG_FIELDS} } }`,
      )

      expect(empty.agents).toEqual([])
      expect(empty.agentConfigs).toEqual([])
      expect(await exists(join(root, '.codex'))).toBe(false)

      const schema = await queryGraphql<{
        readonly agentConfigSchema: {
          readonly groups: readonly { readonly id: string }[]
          readonly collections: readonly { readonly id: string }[]
        }
      }>(endpoint, '{ agentConfigSchema }')

      expect(schema.agentConfigSchema.groups.map((group) => group.id)).toEqual([
        'model',
        'general',
        'access',
        'tools',
        'skills',
      ])
      expect(
        schema.agentConfigSchema.collections.map((collection) => collection.id),
      ).toContain('model_providers')

      const settingsSchema = await queryGraphql<{
        readonly agentSettingsSchema: {
          readonly groups: readonly {
            readonly fields: readonly { readonly path: readonly string[] }[]
          }[]
          readonly collections: readonly unknown[]
        }
      }>(endpoint, '{ agentSettingsSchema }')

      expect(settingsSchema.agentSettingsSchema.collections).toEqual([])
      expect(
        settingsSchema.agentSettingsSchema.groups.flatMap((group) =>
          group.fields.map((field) => field.path.join('.')),
        ),
      ).toEqual(
        expect.arrayContaining([
          'instructions',
          'developer_instructions',
          'approval_policy',
          'sandbox_mode',
        ]),
      )

      const draft = await queryGraphql<{
        readonly agentConfigDraft: {
          readonly exists: boolean
          readonly configText: string
        }
      }>(endpoint, '{ agentConfigDraft { exists configText } }')

      expect(draft.agentConfigDraft.exists).toBe(false)
      expect(draft.agentConfigDraft.configText).toContain(
        'model_provider = "polza"',
      )
      expect(draft.agentConfigDraft.configText).toContain(
        'env_key = "POLZA_API_KEY"',
      )

      const mainConfig = await queryGraphql<{
        readonly createAgentConfig: ConfigView
      }>(
        endpoint,
        `mutation {
          createAgentConfig(name: "Основная конфигурация", folder: ".codex") { ${CONFIG_FIELDS} }
        }`,
      )

      expect(mainConfig.createAgentConfig).toMatchObject({
        name: 'Основная конфигурация',
        folder: '.codex',
        issues: [],
        config: {
          model: 'deepseek/deepseek-v4.1-flash-1214',
          model_provider: 'polza',
          model_providers: {
            polza: {
              base_url: 'https://polza.ai/api/v1/',
              env_key: 'POLZA_API_KEY',
            },
          },
        },
      })
      expect(mainConfig.createAgentConfig.filePath).toBe(
        join(root, '.codex', 'config.toml'),
      )
      expect(await exists(mainConfig.createAgentConfig.filePath)).toBe(true)

      const localConfig = await queryGraphql<{
        readonly createAgentConfig: ConfigView
      }>(
        endpoint,
        `mutation($configText: String!) {
          createAgentConfig(name: "Локальная", configText: $configText) { ${CONFIG_FIELDS} }
        }`,
        { configText: LOCAL_CONFIG_TEXT },
      )

      expect(localConfig.createAgentConfig).toMatchObject({
        name: 'Локальная',
        folder: null,
        config: {
          model: 'gpt-5.1',
          model_provider: 'local',
        },
      })
      expect(localConfig.createAgentConfig.filePath).toBe(
        join(
          root,
          'storage',
          'configs',
          localConfig.createAgentConfig.id,
          'config.toml',
        ),
      )
      expect(await exists(localConfig.createAgentConfig.filePath)).toBe(true)

      const created = await queryGraphql<{
        readonly createAgent: AgentView
      }>(
        endpoint,
        `mutation($configId: String!) {
          createAgent(name: "Первый", configId: $configId) { ${AGENT_FIELDS} }
        }`,
        { configId: mainConfig.createAgentConfig.id },
      )

      expect(created.createAgent).toMatchObject({
        name: 'Первый',
        configId: mainConfig.createAgentConfig.id,
        configName: 'Основная конфигурация',
        configFolder: '.codex',
        settings: {},
      })
      expect(await readFile(join(root, '.codex', 'config.toml'), 'utf8')).toBe(
        mainConfig.createAgentConfig.configText,
      )

      const providers = await queryGraphql<{
        readonly agentProviders: readonly {
          readonly id: string
          readonly title: string
          readonly available: boolean
        }[]
      }>(endpoint, '{ agentProviders { id title available } }')

      expect(providers.agentProviders).toContainEqual({
        id: created.createAgent.id,
        title: 'Первый',
        available: true,
      })

      const secondOnSameConfig = await queryGraphql<{
        readonly createAgent: AgentView
      }>(
        endpoint,
        `mutation($configId: String!) {
          createAgent(
            name: "Второй"
            configId: $configId
            settings: { instructions: "Отвечай кратко" }
          ) { ${AGENT_FIELDS} }
        }`,
        { configId: mainConfig.createAgentConfig.id },
      )

      expect(secondOnSameConfig.createAgent).toMatchObject({
        name: 'Второй',
        configId: mainConfig.createAgentConfig.id,
        configFolder: '.codex',
        settings: { instructions: 'Отвечай кратко' },
      })
      expect(secondOnSameConfig.createAgent.id).not.toBe(created.createAgent.id)

      const duplicateGlobalConfig = await requestGraphql(
        endpoint,
        `mutation {
          createAgentConfig(name: "Ещё одна глобальная", folder: ".codex") { id }
        }`,
      )

      expect(duplicateGlobalConfig.errors?.[0]?.extensions?.code).toBe(
        'agent_config_folder_taken',
      )

      const invalidFolder = await requestGraphql(
        endpoint,
        `mutation {
          createAgentConfig(name: "Плохая", folder: "../escape") { id }
        }`,
      )

      expect(invalidFolder.errors?.[0]?.extensions?.code).toBe(
        'agent_config_folder_invalid',
      )

      const local = await queryGraphql<{
        readonly createAgent: AgentView
      }>(
        endpoint,
        `mutation($configId: String!) {
          createAgent(name: "Писатель", configId: $configId) { ${AGENT_FIELDS} }
        }`,
        { configId: localConfig.createAgentConfig.id },
      )

      expect(local.createAgent).toMatchObject({
        name: 'Писатель',
        configId: localConfig.createAgentConfig.id,
        configName: 'Локальная',
        configFolder: null,
      })
      expect(local.createAgent.id).not.toBe(created.createAgent.id)

      const updatedConfig = await queryGraphql<{
        readonly updateAgentConfig: ConfigView
      }>(
        endpoint,
        `mutation($id: String!, $configText: String!) {
          updateAgentConfig(id: $id, name: "Общая Polza", configText: $configText) { ${CONFIG_FIELDS} }
        }`,
        {
          id: mainConfig.createAgentConfig.id,
          configText: LOCAL_CONFIG_TEXT,
        },
      )

      expect(updatedConfig.updateAgentConfig.name).toBe('Общая Polza')
      expect(updatedConfig.updateAgentConfig.folder).toBe('.codex')
      expect(await readFile(join(root, '.codex', 'config.toml'), 'utf8')).toBe(
        LOCAL_CONFIG_TEXT,
      )

      const afterConfigUpdate = await queryGraphql<{
        readonly agents: readonly AgentView[]
      }>(endpoint, `{ agents { ${AGENT_FIELDS} } }`)

      expect(afterConfigUpdate.agents.map((agent) => agent.configName)).toEqual(
        ['Общая Polza', 'Общая Polza', 'Локальная'],
      )

      const deleteUsed = await requestGraphql(
        endpoint,
        'mutation($id: String!) { deleteAgentConfig(id: $id) }',
        { id: mainConfig.createAgentConfig.id },
      )

      expect(deleteUsed.errors?.[0]?.extensions?.code).toBe(
        'agent_config_in_use',
      )

      const updatedAgent = await queryGraphql<{
        readonly updateAgent: AgentView
      }>(
        endpoint,
        `mutation($id: String!, $configId: String!, $settings: JSON) {
          updateAgent(
            id: $id
            name: "Переименованный"
            configId: $configId
            settings: $settings
          ) { ${AGENT_FIELDS} }
        }`,
        {
          id: created.createAgent.id,
          configId: localConfig.createAgentConfig.id,
          settings: {
            instructions: 'Индивидуальные инструкции',
            approval_policy: 'untrusted',
            sandbox_mode: 'read-only',
            features: { goals: false },
          },
        },
      )

      expect(updatedAgent.updateAgent).toMatchObject({
        name: 'Переименованный',
        configId: localConfig.createAgentConfig.id,
        configName: 'Локальная',
        configFolder: null,
        settings: {
          instructions: 'Индивидуальные инструкции',
          approval_policy: 'untrusted',
          sandbox_mode: 'read-only',
          features: { goals: false },
        },
      })
      expect(await readFile(join(root, '.codex', 'config.toml'), 'utf8')).toBe(
        LOCAL_CONFIG_TEXT,
      )

      const providersAfterRename = await queryGraphql<{
        readonly agentProviders: readonly {
          readonly id: string
          readonly title: string
        }[]
      }>(endpoint, '{ agentProviders { id title } }')

      expect(providersAfterRename.agentProviders).toContainEqual({
        id: created.createAgent.id,
        title: 'Переименованный',
      })

      await queryGraphql(
        endpoint,
        'mutation($id: String!) { deleteAgent(id: $id) }',
        { id: secondOnSameConfig.createAgent.id },
      )

      await queryGraphql(
        endpoint,
        'mutation($id: String!) { deleteAgentConfig(id: $id) }',
        { id: mainConfig.createAgentConfig.id },
      )
      expect(await exists(join(root, '.codex', 'config.toml'))).toBe(true)

      await queryGraphql(
        endpoint,
        'mutation($id: String!) { deleteAgent(id: $id) }',
        { id: local.createAgent.id },
      )
      await queryGraphql(
        endpoint,
        'mutation($id: String!) { deleteAgent(id: $id) }',
        { id: created.createAgent.id },
      )
      expect(
        await exists(
          join(root, 'storage', 'configs', localConfig.createAgentConfig.id),
        ),
      ).toBe(true)

      await queryGraphql(
        endpoint,
        'mutation($id: String!) { deleteAgentConfig(id: $id) }',
        { id: localConfig.createAgentConfig.id },
      )
      expect(
        await exists(
          join(root, 'storage', 'configs', localConfig.createAgentConfig.id),
        ),
      ).toBe(false)

      const missingConfig = await requestGraphql(
        endpoint,
        `query { agentConfig(id: "${mainConfig.createAgentConfig.id}") { id } }`,
      )

      expect(missingConfig.errors?.[0]?.extensions?.code).toBe(
        'agent_config_not_found',
      )

      const missing = await requestGraphql(
        endpoint,
        `query { agent(id: "missing") { id } }`,
      )

      expect(missing.errors?.[0]?.extensions?.code).toBe('agent_not_configured')
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })
})
