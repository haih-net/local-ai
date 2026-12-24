// @vitest-environment node

import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import type { Knex } from 'knex'

import { createCoreServer } from './createCoreServer'
import { createDatabase } from './database'

/** Создаёт отдельную SQLite-базу в памяти для изолированного теста. */
function createInMemoryDatabase(): Knex {
  vi.stubEnv('DATABASE_CLIENT', 'sqlite')
  vi.stubEnv('DATABASE_FILENAME', ':memory:')
  return createDatabase()
}

/** Проверяет, что HTTP-ядро отвечает независимо от состояния каталога плагинов. */
async function expectHealthyCore(
  server: Awaited<ReturnType<typeof createCoreServer>>,
): Promise<void> {
  const health = await fetch(`${server.url}/health`)
  expect(health.status).toBe(200)
  await expect(health.json()).resolves.toEqual({ status: 'ok' })

  const response = await fetch(`${server.url}/api/graphql`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      query: '{ agentProviders { id } plugins { id } }',
    }),
  })

  const body = (await response.json()) as {
    readonly data?: { readonly plugins: readonly unknown[] }
    readonly errors?: readonly unknown[]
  }

  expect(response.status).toBe(200)
  expect(body.errors).toBeUndefined()
  expect(body.data?.plugins).toEqual([])
}

describe('устойчивость ядра', () => {
  it('обслуживает API, когда каталога плагинов ещё нет', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-core-no-plugins-'))
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: join(root, 'missing-plugins'),
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary: join(root, 'missing-codex') },
    })

    try {
      await expectHealthyCore(server)
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('обслуживает API, когда каталог плагинов недоступен для чтения', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-core-bad-plugins-'))
    const pluginsFile = join(root, 'plugins-is-file')
    await writeFile(pluginsFile, 'not a directory', 'utf8')
    const errorLog = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)

    const server = await createCoreServer({
      port: 0,
      pluginsRoot: pluginsFile,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary: join(root, 'missing-codex') },
    })

    try {
      await expectHealthyCore(server)
      expect(errorLog).toHaveBeenCalled()
    } finally {
      errorLog.mockRestore()
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })
})
