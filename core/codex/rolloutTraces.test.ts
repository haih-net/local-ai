// @vitest-environment node

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { zstdCompressSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  MAX_INFERENCE_REQUESTS_LIMIT,
  hasRolloutTraceBundles,
  normalizeTraceLimit,
  readRolloutTraceRequests,
} from './rolloutTraces'

interface ShardRecordFixture {
  readonly id: string
  readonly body: string
}

interface TraceCallFixture {
  readonly inferenceCallId: string
  readonly turnId?: string
  readonly timeMs: number
  readonly body: string
  readonly payloadId?: string
  readonly shard?: number
  readonly omitFromShard?: boolean
}

interface BundleFixture {
  readonly traceId: string
  readonly threadId: string
  readonly calls: readonly TraceCallFixture[]
  readonly payloads?: Readonly<Record<number, readonly ShardRecordFixture[]>>
  readonly writeShards?: boolean
}

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'local-ai-rollout-traces-'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

/** Собирает распакованный шард из записей `u16 len(id) | u64 len(body) | id | body`. */
function encodeShardRecords(records: readonly ShardRecordFixture[]): Buffer {
  const chunks: Buffer[] = []
  for (const record of records) {
    const id = Buffer.from(record.id, 'utf8')
    const body = Buffer.from(record.body, 'utf8')
    const header = Buffer.alloc(10)
    header.writeUInt16LE(id.length, 0)
    header.writeBigUInt64LE(BigInt(body.length), 2)
    chunks.push(header, id, body)
  }
  return Buffer.concat(chunks)
}

/** Записывает синтетический trace-бандл Codex в `<home>/rollout-traces`. */
async function writeBundle(
  homeDirectory: string,
  fixture: BundleFixture,
): Promise<string> {
  const directory = join(
    homeDirectory,
    'rollout-traces',
    `trace-${fixture.traceId}-${fixture.threadId}`,
  )

  await mkdir(join(directory, 'payloads'), { recursive: true })
  await writeFile(
    join(directory, 'manifest.json'),
    JSON.stringify({
      schema_version: 3,
      trace_id: fixture.traceId,
      rollout_id: fixture.threadId,
      root_thread_id: fixture.threadId,
      started_at_unix_ms: fixture.calls[0]?.timeMs ?? 1_700_000_000_000,
      raw_event_log: 'trace.jsonl',
      payloads_dir: 'payloads',
    }),
    'utf8',
  )

  const lines = fixture.calls.flatMap((call, index) => {
    const events: string[] = []
    events.push(
      JSON.stringify({
        schema_version: 3,
        seq: index * 2 + 1,
        wall_time_unix_ms: call.timeMs,
        rollout_id: fixture.threadId,
        thread_id: fixture.threadId,
        codex_turn_id: call.turnId ?? null,
        payload: {
          type: 'inference_started',
          inference_call_id: call.inferenceCallId,
          thread_id: fixture.threadId,
          codex_turn_id: call.turnId,
          request_payload: {
            raw_payload_id: call.payloadId ?? `raw_payload:${index + 1}`,
            kind: { type: 'inference_request' },
            shard: call.shard ?? 1,
          },
        },
      }),
    )
    events.push(
      JSON.stringify({
        schema_version: 3,
        seq: index * 2 + 2,
        wall_time_unix_ms: call.timeMs + 10,
        payload: {
          type: 'inference_completed',
          inference_call_id: call.inferenceCallId,
        },
      }),
    )
    return events
  })

  await writeFile(
    join(directory, 'trace.jsonl'),
    `${lines.join('\n')}\n`,
    'utf8',
  )

  if (fixture.writeShards === false) {
    return directory
  }

  const payloads = fixture.payloads ?? {
    1: fixture.calls
      .filter((call) => (call.shard ?? 1) === 1 && call.omitFromShard !== true)
      .map((call, index) => ({
        id: call.payloadId ?? `raw_payload:${index + 1}`,
        body: call.body,
      })),
  }

  for (const [shard, records] of Object.entries(payloads)) {
    await writeFile(
      join(directory, 'payloads', `${shard.padStart(6, '0')}.zst`),
      zstdCompressSync(encodeShardRecords(records)),
    )
  }

  return directory
}

describe('readRolloutTraceRequests', () => {
  it('отдаёт полное тело запроса вместе с id, traceId, временем и ходом', async () => {
    const body = JSON.stringify({
      model: 'gpt-5',
      stream: true,
      input: [{ role: 'user', content: 'Привет' }],
    })

    await writeBundle(root, {
      traceId: 'trace-1',
      threadId: 'thread-1',
      calls: [
        {
          inferenceCallId: 'call-1',
          turnId: 'turn-1',
          timeMs: 1_700_000_000_000,
          body,
        },
      ],
    })

    const requests = await readRolloutTraceRequests({
      homeDirectory: root,
      threadId: 'thread-1',
    })

    expect(requests).toEqual([
      {
        id: 'call-1',
        traceId: 'trace-1',
        createdAt: '2023-11-14T22:13:20.000Z',
        body,
        turnId: 'turn-1',
        attempt: 1,
      },
    ])
  })

  it('возвращает пустой список, если каталога или бандла диалога нет', async () => {
    expect(
      await readRolloutTraceRequests({
        homeDirectory: root,
        threadId: 'thread-missing',
      }),
    ).toEqual([])

    await mkdir(join(root, 'rollout-traces'), { recursive: true })
    expect(
      await readRolloutTraceRequests({
        homeDirectory: root,
        threadId: 'thread-missing',
      }),
    ).toEqual([])
  })

  it('не отдаёт бандлы другого диалога с похожим суффиксом', async () => {
    await writeBundle(root, {
      traceId: 'trace-1',
      threadId: 'thread-1',
      calls: [
        {
          inferenceCallId: 'call-1',
          timeMs: 1_700_000_000_000,
          body: '{"ok":true}',
        },
      ],
    })
    await writeBundle(root, {
      traceId: 'trace-2',
      threadId: 'thread-10',
      calls: [
        {
          inferenceCallId: 'call-10',
          timeMs: 1_700_000_000_000,
          body: '{"ok":10}',
        },
      ],
    })

    const requests = await readRolloutTraceRequests({
      homeDirectory: root,
      threadId: 'thread-1',
    })

    expect(requests.map((request) => request.id)).toEqual(['call-1'])
  })

  it('сортирует запросы по времени, нумерует попытки и отдаёт последние limit', async () => {
    await writeBundle(root, {
      traceId: 'trace-1',
      threadId: 'thread-1',
      calls: [
        {
          inferenceCallId: 'call-1',
          turnId: 'turn-1',
          timeMs: 1_700_000_000_000,
          body: '{"n":1}',
        },
      ],
    })
    await writeBundle(root, {
      traceId: 'trace-2',
      threadId: 'thread-1',
      calls: [
        {
          inferenceCallId: 'call-2',
          turnId: 'turn-1',
          timeMs: 1_700_000_001_000,
          body: '{"n":2}',
        },
        {
          inferenceCallId: 'call-3',
          turnId: 'turn-2',
          timeMs: 1_700_000_002_000,
          body: '{"n":3}',
        },
      ],
    })

    const last = await readRolloutTraceRequests({
      homeDirectory: root,
      threadId: 'thread-1',
      limit: 2,
    })

    expect(last.map((request) => request.id)).toEqual(['call-2', 'call-3'])
    expect(last.map((request) => request.attempt)).toEqual([2, 1])

    const all = await readRolloutTraceRequests({
      homeDirectory: root,
      threadId: 'thread-1',
      limit: 100,
    })

    expect(all.map((request) => request.id)).toEqual([
      'call-1',
      'call-2',
      'call-3',
    ])
    expect(all.map((request) => request.attempt)).toEqual([1, 2, 1])
  })

  it('читает payload из номера шарда, указанного в событии', async () => {
    await writeBundle(root, {
      traceId: 'trace-1',
      threadId: 'thread-1',
      calls: [
        {
          inferenceCallId: 'call-1',
          timeMs: 1_700_000_000_000,
          body: '{"from":"first"}',
          payloadId: 'raw_payload:1',
          shard: 1,
        },
        {
          inferenceCallId: 'call-2',
          timeMs: 1_700_000_001_000,
          body: '{"from":"second"}',
          payloadId: 'raw_payload:2',
          shard: 2,
        },
      ],
      payloads: {
        1: [{ id: 'raw_payload:1', body: '{"from":"first"}' }],
        2: [{ id: 'raw_payload:2', body: '{"from":"second"}' }],
      },
    })

    const requests = await readRolloutTraceRequests({
      homeDirectory: root,
      threadId: 'thread-1',
    })

    expect(requests.map((request) => request.body)).toEqual([
      '{"from":"first"}',
      '{"from":"second"}',
    ])
  })

  it('пропускает битый payload и отсутствующий шард, сообщая предупреждением', async () => {
    await writeBundle(root, {
      traceId: 'trace-1',
      threadId: 'thread-1',
      calls: [
        {
          inferenceCallId: 'call-broken-json',
          timeMs: 1_700_000_000_000,
          body: 'not a json',
          payloadId: 'raw_payload:1',
        },
        {
          inferenceCallId: 'call-missing-payload',
          timeMs: 1_700_000_001_000,
          body: '{"ok":true}',
          payloadId: 'raw_payload:missing',
        },
        {
          inferenceCallId: 'call-ok',
          timeMs: 1_700_000_002_000,
          body: '{"ok":true}',
          payloadId: 'raw_payload:3',
        },
      ],
      payloads: {
        1: [
          { id: 'raw_payload:1', body: 'not a json' },
          { id: 'raw_payload:3', body: '{"ok":true}' },
        ],
      },
    })

    const warnings: string[] = []
    const requests = await readRolloutTraceRequests({
      homeDirectory: root,
      threadId: 'thread-1',
      warn: (message) => warnings.push(message),
    })

    expect(requests.map((request) => request.id)).toEqual(['call-ok'])
    expect(warnings).toHaveLength(2)
  })

  it('не падает на отсутствующем шарде и сообщает предупреждение', async () => {
    await writeBundle(root, {
      traceId: 'trace-1',
      threadId: 'thread-1',
      calls: [
        {
          inferenceCallId: 'call-1',
          timeMs: 1_700_000_000_000,
          body: '{"ok":true}',
        },
      ],
      writeShards: false,
    })

    const warnings: string[] = []
    const requests = await readRolloutTraceRequests({
      homeDirectory: root,
      threadId: 'thread-1',
      warn: (message) => warnings.push(message),
    })

    expect(requests).toEqual([])
    expect(warnings).toHaveLength(1)
  })
})

describe('hasRolloutTraceBundles', () => {
  it('находит бандл своего диалога и не путает его с диалогом с похожим суффиксом', async () => {
    expect(
      await hasRolloutTraceBundles({
        homeDirectory: root,
        threadId: 'thread-1',
      }),
    ).toBe(false)

    await writeBundle(root, {
      traceId: 'trace-1',
      threadId: 'thread-10',
      calls: [
        {
          inferenceCallId: 'call-10',
          timeMs: 1_700_000_000_000,
          body: '{"ok":true}',
        },
      ],
    })

    expect(
      await hasRolloutTraceBundles({
        homeDirectory: root,
        threadId: 'thread-1',
      }),
    ).toBe(false)

    await writeBundle(root, {
      traceId: 'trace-2',
      threadId: 'thread-1',
      calls: [
        {
          inferenceCallId: 'call-1',
          timeMs: 1_700_000_000_000,
          body: '{"ok":true}',
        },
      ],
    })

    expect(
      await hasRolloutTraceBundles({
        homeDirectory: root,
        threadId: 'thread-1',
      }),
    ).toBe(true)
  })
})

describe('normalizeTraceLimit', () => {
  it('по умолчанию даёт 20, ограничивает снизу единицей и сверху максимумом', () => {
    expect(normalizeTraceLimit(undefined)).toBe(20)
    expect(normalizeTraceLimit(0)).toBe(1)
    expect(normalizeTraceLimit(500)).toBe(MAX_INFERENCE_REQUESTS_LIMIT)
    expect(normalizeTraceLimit(7.9)).toBe(7)
    expect(normalizeTraceLimit(Number.NaN)).toBe(20)
  })
})
