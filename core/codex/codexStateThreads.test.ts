// @vitest-environment node

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { findCodexStateDb, listCodexStateThreads } from './codexStateThreads'

let home: string

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'local-ai-codex-state-'))
})

afterEach(async () => {
  await rm(home, { recursive: true, force: true })
})

/** Создаёт `<home>/state_<version>.sqlite` со схемой `threads` и строками. */
function writeStateDb(
  version: number,
  rows: readonly Record<string, unknown>[],
  options: { readonly spawnEdges?: boolean } = {},
): void {
  const db = new Database(join(home, `state_${version}.sqlite`))
  db.exec(`CREATE TABLE threads (
    id TEXT PRIMARY KEY, rollout_path TEXT, created_at INTEGER, updated_at INTEGER,
    tokens_used INTEGER, originator TEXT, cwd TEXT, archived INTEGER,
    name TEXT, title TEXT, preview TEXT
  )`)
  if (options.spawnEdges === true) {
    db.exec(`CREATE TABLE thread_spawn_edges (
      parent_thread_id TEXT NOT NULL, child_thread_id TEXT PRIMARY KEY
    )`)
  }
  const insert = db.prepare(
    `INSERT INTO threads (id, rollout_path, created_at, updated_at, tokens_used,
      originator, cwd, archived, name, title, preview)
     VALUES (@id, @rolloutPath, @createdAt, @updatedAt, @tokensUsed, @originator,
      '/repo', @archived, @name, NULL, @preview)`,
  )

  for (const row of rows) {
    insert.run({
      rolloutPath: null,
      createdAt: 1_766_800_000,
      updatedAt: 1_766_800_000,
      tokensUsed: 0,
      originator: null,
      archived: 0,
      name: null,
      preview: '',
      ...row,
    })
  }
  db.close()
}

describe('findCodexStateDb', () => {
  it('берёт самый свежий файл состояния и возвращает null, если файлов нет', async () => {
    expect(await findCodexStateDb(home)).toBeNull()
    writeStateDb(4, [])
    writeStateDb(5, [])
    expect(await findCodexStateDb(home)).toBe(join(home, 'state_5.sqlite'))
    expect(await findCodexStateDb(join(home, 'нет-папки'))).toBeNull()
  })
})

describe('listCodexStateThreads', () => {
  it('читает треды из базы состояния, не проверяя файлы сессий', async () => {
    writeStateDb(
      5,
      [
        {
          id: 'thread-old',
          createdAt: 1_766_800_000,
          updatedAt: 1_766_800_100,
          originator: 'local-ai-core:agent-1',
          name: 'Старый',
          preview: 'первый',
          tokensUsed: 4200,
        },
        {
          id: 'thread-new',
          createdAt: 1_766_800_200,
          updatedAt: 1_766_800_300,
          originator: 'local-ai-core:agent-1',
          name: null,
          preview: 'второй',
        },
        {
          id: 'thread-archived',
          updatedAt: 1_766_800_400,
          archived: 1,
          preview: 'в архиве',
        },
        {
          id: 'thread-sub',
          updatedAt: 1_766_800_500,
          originator: 'local-ai-core:agent-1',
          preview: 'субагент',
        },
      ],
      { spawnEdges: true },
    )

    const threads = await listCodexStateThreads(home)

    expect(threads.map((thread) => thread.id)).toEqual([
      'thread-sub',
      'thread-new',
      'thread-old',
    ])
    expect(threads[2]).toEqual({
      id: 'thread-old',
      title: 'Старый',
      preview: 'первый',
      createdAt: new Date(1_766_800_000_000).toISOString(),
      updatedAt: new Date(1_766_800_100_000).toISOString(),
      originator: 'local-ai-core:agent-1',
      parentThreadId: null,
      tokensUsed: 4200,
    })
    expect(threads[1]?.title).toBeNull()
    expect(threads[1]?.tokensUsed).toBe(0)
  })

  it('читает родителя из thread_spawn_edges и не падает без таблицы', async () => {
    writeStateDb(5, [{ id: 'child', preview: 'подзадача' }], {
      spawnEdges: true,
    })
    const db = new Database(join(home, 'state_5.sqlite'))
    db.prepare(
      'INSERT INTO thread_spawn_edges (parent_thread_id, child_thread_id) VALUES (?, ?)',
    ).run('parent', 'child')
    db.close()

    expect((await listCodexStateThreads(home))[0]?.parentThreadId).toBe(
      'parent',
    )

    const otherHome = await mkdtemp(join(tmpdir(), 'local-ai-codex-state-'))
    try {
      const plain = new Database(join(otherHome, 'state_2.sqlite'))
      plain.exec(`CREATE TABLE threads (
        id TEXT PRIMARY KEY, rollout_path TEXT, created_at INTEGER, updated_at INTEGER,
        tokens_used INTEGER, originator TEXT, cwd TEXT, archived INTEGER,
        title TEXT, first_user_message TEXT
      )`)
      plain
        .prepare(
          `INSERT INTO threads (id, rollout_path, created_at, updated_at, tokens_used,
            originator, cwd, archived, title, first_user_message)
           VALUES (?, NULL, ?, ?, 0, NULL, '/repo', 0, ?, ?)`,
        )
        .run(
          'old-schema',
          1_766_800_000,
          1_766_800_100,
          'Старая схема',
          'первое сообщение',
        )
      plain.close()

      const threads = await listCodexStateThreads(otherHome)
      expect(threads).toHaveLength(1)
      expect(threads[0]).toMatchObject({
        id: 'old-schema',
        title: null,
        preview: 'первое сообщение',
        parentThreadId: null,
      })
    } finally {
      await rm(otherHome, { recursive: true, force: true })
    }
  })

  it('отдаёт tokensUsed = 0, если колонки tokens_used в базе нет', async () => {
    const db = new Database(join(home, 'state_3.sqlite'))
    db.exec(`CREATE TABLE threads (
      id TEXT PRIMARY KEY, rollout_path TEXT, created_at INTEGER, updated_at INTEGER,
      originator TEXT, cwd TEXT, archived INTEGER, name TEXT, preview TEXT
    )`)
    db.prepare(
      `INSERT INTO threads (id, rollout_path, created_at, updated_at, originator,
        cwd, archived, name, preview)
       VALUES ('no-tokens', NULL, 1_766_800_000, 1_766_800_100, NULL, '/repo', 0,
        NULL, '')`,
    ).run()
    db.close()

    const threads = await listCodexStateThreads(home)

    expect(threads[0]?.tokensUsed).toBe(0)
  })

  it('возвращает пустой список, если базы состояния ещё нет', async () => {
    expect(await listCodexStateThreads(home)).toEqual([])
  })
})
