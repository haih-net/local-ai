/** Чтение списка тредов Codex из его файла состояния `state_<N>.sqlite`. */
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import Database from 'better-sqlite3'

import type { CoreCodexThreadSummary } from './codexThreads'

/** Имя файла состояния Codex в `CODEX_HOME`: версия схемы в имени файла. */
const STATE_DB_FILE = /^state_(\d+)\.sqlite$/

/** Строка таблицы `threads` с родителем из `thread_spawn_edges`. */
interface ThreadRow {
  readonly id: unknown
  readonly created_at: unknown
  readonly updated_at: unknown
  readonly originator: unknown
  readonly name: unknown
  readonly preview: unknown
  readonly parent_id: unknown
  readonly tokens_used: unknown
}

/** Находит самый свежий файл состояния Codex в `CODEX_HOME`; null — файла нет. */
export async function findCodexStateDb(
  homeDirectory: string,
): Promise<string | null> {
  let entries: readonly string[]
  try {
    entries = await readdir(homeDirectory)
  } catch {
    return null
  }
  let best: { readonly file: string; readonly version: number } | undefined
  for (const entry of entries) {
    const match = STATE_DB_FILE.exec(entry)
    if (match === null) continue
    const version = Number(match[1])
    if (best === undefined || version > best.version) {
      best = { file: entry, version }
    }
  }
  return best === undefined ? null : join(homeDirectory, best.file)
}

/** Есть ли таблица в базе Codex. */
function hasTable(db: Database.Database, name: string): boolean {
  return (
    db
      .prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?`)
      .get(name) !== undefined
  )
}

/** Колонки таблицы, чтобы читать старые версии схемы Codex без ошибок. */
function tableColumns(
  db: Database.Database,
  name: string,
): ReadonlySet<string> {
  const rows = db.prepare(`PRAGMA table_info(${name})`).all() as ReadonlyArray<{
    readonly name: unknown
  }>

  return new Set(rows.map((row) => String(row.name)))
}

/** Переводит unix-секунды Codex в ISO-строку; null — значение некорректно. */
function unixSecondsToIso(value: unknown): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null
  }
  return new Date(value * 1_000).toISOString()
}

/** Число использованных токенов; 0 — колонки нет или значение некорректно. */
function tokensUsedOrZero(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return 0
  }
  return Math.trunc(value)
}

/** Непустой текст без лишних пробелов; null — пусто. */
function trimmedOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length === 0 ? null : text
}

/**
 * Читает треды Codex из файла состояния: метаданные и первое сообщение, без
 * обращения к файлам сессий. Пустой список — базы состояния ещё нет.
 */
export async function listCodexStateThreads(
  homeDirectory: string,
): Promise<readonly CoreCodexThreadSummary[]> {
  const dbPath = await findCodexStateDb(homeDirectory)
  if (dbPath === null) {
    return []
  }
  const db = new Database(dbPath, { readonly: true, fileMustExist: true })
  try {
    if (!hasTable(db, 'threads')) {
      return []
    }
    const columns = tableColumns(db, 'threads')
    const withParent = hasTable(db, 'thread_spawn_edges')
    const nameExpr = columns.has('name') ? 't.name' : 'NULL'
    const previewExpr = columns.has('preview')
      ? 't.preview'
      : columns.has('first_user_message')
        ? 't.first_user_message'
        : "''"

    const tokensExpr = columns.has('tokens_used') ? 't.tokens_used' : 'NULL'

    const parentExpr = withParent ? 'e.parent_thread_id' : 'NULL'
    const parentJoin = withParent
      ? 'LEFT JOIN thread_spawn_edges AS e ON e.child_thread_id = t.id'
      : ''

    const archivedWhere = columns.has('archived') ? 'WHERE t.archived = 0' : ''
    const rows = db
      .prepare(
        `SELECT t.id, t.created_at, t.updated_at, t.originator,
                ${nameExpr} AS name, ${previewExpr} AS preview,
                ${parentExpr} AS parent_id, ${tokensExpr} AS tokens_used
           FROM threads AS t
           ${parentJoin}
           ${archivedWhere}
          ORDER BY t.updated_at DESC, t.id ASC`,
      )
      .all() as readonly ThreadRow[]

    const threads: CoreCodexThreadSummary[] = []
    for (const row of rows) {
      if (typeof row.id !== 'string' || row.id.length === 0) continue
      const createdAt = unixSecondsToIso(row.created_at)
      const updatedAt = unixSecondsToIso(row.updated_at)
      if (createdAt === null || updatedAt === null) continue
      threads.push({
        id: row.id,
        title: trimmedOrNull(row.name),
        preview: typeof row.preview === 'string' ? row.preview : '',
        createdAt,
        updatedAt,
        originator: typeof row.originator === 'string' ? row.originator : null,
        parentThreadId:
          typeof row.parent_id === 'string' ? row.parent_id : null,
        tokensUsed: tokensUsedOrZero(row.tokens_used),
      })
    }
    return threads
  } finally {
    db.close()
  }
}
