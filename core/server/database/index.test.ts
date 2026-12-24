// @vitest-environment node

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Knex } from 'knex'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createDatabase, migrateDatabase } from './index'

let database: Knex | undefined

afterEach(async () => {
  await database?.destroy()
  database = undefined
  vi.unstubAllEnvs()
})

/** Создаёт временную БД SQLite с отдельным файлом и применяет миграции. */
async function createMigratedDatabase(): Promise<{
  readonly directory: string
  readonly db: Knex
}> {
  const directory = await mkdtemp(join(tmpdir(), 'local-ai-database-'))
  vi.stubEnv('DATABASE_CLIENT', 'sqlite')
  vi.stubEnv('DATABASE_FILENAME', join(directory, 'database.sqlite'))
  const db = createDatabase()
  database = db
  await migrateDatabase(db)
  return { directory, db }
}

describe('База данных ядра', () => {
  it('применяет миграции и не повторяет их при следующем запуске', async () => {
    const { directory, db } = await createMigratedDatabase()
    try {
      expect(await db.schema.hasTable('agents')).toBe(true)
      expect(await db.schema.hasTable('agent_configs')).toBe(true)
      expect(await db.schema.hasColumn('agents', 'configId')).toBe(true)
      expect(await db.schema.hasColumn('agents', 'settings')).toBe(true)
      expect(await db.schema.hasColumn('agents', 'folder')).toBe(false)
      expect(await db.schema.hasColumn('agent_configs', 'folder')).toBe(true)
      expect(await db.schema.hasTable('desktop_shortcuts')).toBe(true)
      expect((await migrateDatabase(db))[1]).toEqual([])
      expect(
        await db('knex_migrations').select('name').orderBy('name'),
      ).toEqual([
        { name: '20261226000000_agents.mjs' },
        { name: '20261226000001_desktop_shortcuts.mjs' },
        { name: '20261226000002_agent_configs.mjs' },
        { name: '20261226000003_agent_settings.mjs' },
        { name: '20261226000004_agent_config_profiles.mjs' },
      ])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('хранит расположение в конфигурациях и запрещает вторую глобальную .codex', async () => {
    const { directory, db } = await createMigratedDatabase()
    try {
      const createdAt = '2026-12-26T10:00:00.000Z'
      await db('agent_configs').insert({
        id: 'global',
        name: 'Глобальная',
        folder: '.codex',
        createdAt,
        updatedAt: createdAt,
      })

      await expect(
        db('agent_configs').insert({
          id: 'global-2',
          name: 'Вторая глобальная',
          folder: '.codex',
          createdAt,
          updatedAt: createdAt,
        }),
      ).rejects.toThrow()

      await db('agent_configs').insert([
        {
          id: 'local-1',
          name: 'Локальная 1',
          folder: null,
          createdAt,
          updatedAt: createdAt,
        },
        {
          id: 'local-2',
          name: 'Локальная 2',
          folder: null,
          createdAt,
          updatedAt: createdAt,
        },
      ])

      expect(
        await db('agent_configs').select('id', 'folder').orderBy('id'),
      ).toEqual([
        { id: 'global', folder: '.codex' },
        { id: 'local-1', folder: null },
        { id: 'local-2', folder: null },
      ])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('переносит .codex с агента на конфигурацию при миграции и сохраняет настройки', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'local-ai-database-legacy-'))
    vi.stubEnv('DATABASE_CLIENT', 'sqlite')
    vi.stubEnv('DATABASE_FILENAME', join(directory, 'database.sqlite'))
    const db = createDatabase()
    database = db

    try {
      for (let index = 0; index < 4; index += 1) {
        await db.migrate.up()
      }

      const createdAt = '2026-12-26T10:00:00.000Z'
      await db('agent_configs').insert({
        id: 'config-1',
        name: 'Основная конфигурация',
        createdAt,
        updatedAt: createdAt,
      })
      await db('agents').insert({
        id: 'agent-1',
        name: 'ИИ-Агент',
        folder: '.codex',
        configId: 'config-1',
        settings: JSON.stringify({ instructions: 'Кратко' }),
        createdAt,
        updatedAt: createdAt,
      })

      await db.migrate.up()

      expect(await db('agent_configs').select('id', 'folder')).toEqual([
        { id: 'config-1', folder: '.codex' },
      ])
      expect(await db.schema.hasColumn('agents', 'folder')).toBe(false)
      expect(
        await db('agents').select('id', 'name', 'configId', 'settings'),
      ).toEqual([
        {
          id: 'agent-1',
          name: 'ИИ-Агент',
          configId: 'config-1',
          settings: JSON.stringify({ instructions: 'Кратко' }),
        },
      ])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('работает с базой в памяти для изолированных сценариев', async () => {
    vi.stubEnv('DATABASE_CLIENT', 'sqlite')
    vi.stubEnv('DATABASE_FILENAME', ':memory:')
    database = createDatabase()
    await migrateDatabase(database)
    expect(await database.schema.hasTable('agents')).toBe(true)
  })

  it('требует строку подключения при выборе PostgreSQL', () => {
    vi.stubEnv('DATABASE_CLIENT', 'pg')
    vi.stubEnv('DATABASE_URL', '')
    expect(() => createDatabase()).toThrow('DATABASE_URL')
  })

  it('отклоняет неизвестный клиент базы данных', () => {
    vi.stubEnv('DATABASE_CLIENT', 'mysql')
    expect(() => createDatabase()).toThrow('sqlite или pg')
  })
})
