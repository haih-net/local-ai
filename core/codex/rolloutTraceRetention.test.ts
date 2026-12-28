// @vitest-environment node

import { mkdir, mkdtemp, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  DEFAULT_ROLLOUT_TRACE_MAX_BYTES,
  DEFAULT_ROLLOUT_TRACE_RETENTION_DAYS,
  pruneRolloutTraces,
  resolveRolloutTraceRetentionLimits,
  ROLLOUT_TRACE_MAX_BYTES_ENV,
  ROLLOUT_TRACE_RETENTION_DAYS_ENV,
  startRolloutTraceRetention,
} from './rolloutTraceRetention'

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'local-ai-trace-retention-'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

/** Создаёт каталог бандла с файлами и выставляет им время изменения. */
async function writeBundle(
  name: string,
  files: Readonly<Record<string, string>>,
  mtime: Date,
): Promise<string> {
  const directory = join(root, 'rollout-traces', name)
  for (const [relative, content] of Object.entries(files)) {
    const path = join(directory, relative)
    await mkdir(join(path, '..'), { recursive: true })
    await writeFile(path, content, 'utf8')
    await utimes(path, mtime, mtime)
  }
  return directory
}

/** Проверяет, что путь существует. */
async function exists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

describe('pruneRolloutTraces', () => {
  it('удаляет бандлы старше срока хранения и оставляет свежие', async () => {
    const now = new Date('2026-12-28T12:00:00.000Z')
    const old = await writeBundle(
      'trace-old-thread-1',
      { 'manifest.json': '{"trace_id":"old"}', 'trace.jsonl': 'x'.repeat(10) },
      new Date('2026-12-20T12:00:00.000Z'),
    )

    const fresh = await writeBundle(
      'trace-fresh-thread-1',
      {
        'manifest.json': '{"trace_id":"fresh"}',
        'trace.jsonl': 'y'.repeat(10),
      },
      new Date('2026-12-27T12:00:00.000Z'),
    )

    const foreign = join(root, 'rollout-traces', 'not-a-trace')
    await mkdir(foreign, { recursive: true })

    const result = await pruneRolloutTraces(root, {
      limits: { maxAgeMs: 7 * 24 * 60 * 60 * 1_000, maxBytes: 1024 * 1024 },
      now: () => now,
    })

    expect(result).toEqual({
      removedBundles: 1,
      removedBytes: Buffer.byteLength('{"trace_id":"old"}') + 10,
      keptBundles: 1,
      keptBytes: Buffer.byteLength('{"trace_id":"fresh"}') + 10,
    })
    expect(await exists(old)).toBe(false)
    expect(await exists(fresh)).toBe(true)
    expect(await exists(foreign)).toBe(true)
  })

  it('удаляет самые старые бандлы, пока суммарный объём не уложится в лимит', async () => {
    const now = new Date('2026-12-28T12:00:00.000Z')
    const first = await writeBundle(
      'trace-1-thread-1',
      { 'payloads/000001.zst': 'a'.repeat(1000) },
      new Date('2026-12-28T08:00:00.000Z'),
    )

    const second = await writeBundle(
      'trace-2-thread-1',
      { 'payloads/000001.zst': 'b'.repeat(1000) },
      new Date('2026-12-28T09:00:00.000Z'),
    )

    const third = await writeBundle(
      'trace-3-thread-1',
      { 'payloads/000001.zst': 'c'.repeat(1000) },
      new Date('2026-12-28T10:00:00.000Z'),
    )

    const result = await pruneRolloutTraces(root, {
      limits: { maxAgeMs: 30 * 24 * 60 * 60 * 1_000, maxBytes: 2_000 },
      now: () => now,
    })

    expect(result.removedBundles).toBe(1)
    expect(result.keptBundles).toBe(2)
    expect(result.keptBytes).toBe(2_000)
    expect(await exists(first)).toBe(false)
    expect(await exists(second)).toBe(true)
    expect(await exists(third)).toBe(true)
  })

  it('ничего не делает при отсутствии каталога rollout-traces', async () => {
    await expect(pruneRolloutTraces(root)).resolves.toEqual({
      removedBundles: 0,
      removedBytes: 0,
      keptBundles: 0,
      keptBytes: 0,
    })
  })
})

describe('resolveRolloutTraceRetentionLimits', () => {
  it('по умолчанию хранит бандлы 7 дней и до 200 МБ на CODEX_HOME', () => {
    const limits = resolveRolloutTraceRetentionLimits({})
    expect(limits).toEqual({
      maxAgeMs: DEFAULT_ROLLOUT_TRACE_RETENTION_DAYS * 24 * 60 * 60 * 1_000,
      maxBytes: DEFAULT_ROLLOUT_TRACE_MAX_BYTES,
    })
  })

  it('читает границы из переменных окружения и игнорирует некорректные значения', () => {
    const limits = resolveRolloutTraceRetentionLimits({
      [ROLLOUT_TRACE_RETENTION_DAYS_ENV]: '3',
      [ROLLOUT_TRACE_MAX_BYTES_ENV]: '1048576',
    })

    expect(limits).toEqual({
      maxAgeMs: 3 * 24 * 60 * 60 * 1_000,
      maxBytes: 1_048_576,
    })

    expect(
      resolveRolloutTraceRetentionLimits({
        [ROLLOUT_TRACE_RETENTION_DAYS_ENV]: '0',
        [ROLLOUT_TRACE_MAX_BYTES_ENV]: 'abc',
      }),
    ).toEqual({
      maxAgeMs: DEFAULT_ROLLOUT_TRACE_RETENTION_DAYS * 24 * 60 * 60 * 1_000,
      maxBytes: DEFAULT_ROLLOUT_TRACE_MAX_BYTES,
    })
  })
})

describe('startRolloutTraceRetention', () => {
  it('выполняет проход сразу при запуске и останавливается по close', async () => {
    const old = await writeBundle(
      'trace-old-thread-1',
      { 'trace.jsonl': 'x' },
      new Date('2026-01-01T00:00:00.000Z'),
    )

    const stop = startRolloutTraceRetention({
      listHomeDirectories: () => [root],
      limits: { maxAgeMs: 1_000, maxBytes: 1_000_000 },
      intervalMs: 60_000,
    })

    const deadline = Date.now() + 2_000
    while ((await exists(old)) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    expect(await exists(old)).toBe(false)
    stop()
  })
})
