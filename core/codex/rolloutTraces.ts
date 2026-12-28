import type { Dirent } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { zstdDecompressSync } from 'node:zlib'

/** Сколько последних запросов к модели возвращать по умолчанию. */
export const DEFAULT_INFERENCE_REQUESTS_LIMIT = 20

/** Максимум запросов к модели, который отдаёт чтение trace-бандлов. */
export const MAX_INFERENCE_REQUESTS_LIMIT = 100

/** Один запрос к модели, восстановленный из trace-бандла Codex. */
export interface CoreCodexInferenceRequest {
  /** `inference_call_id` события `inference_started` (уникален для попытки). */
  readonly id: string
  /** `trace_id` бандла, в котором записан запрос. */
  readonly traceId: string
  /** Время начала запроса (ISO) из `wall_time_unix_ms`. */
  readonly createdAt: string
  /** Полное JSON-тело запроса, ушедшего провайдеру (как записано Codex). */
  readonly body: string
  /** `codex_turn_id`, если записан в трассе. */
  readonly turnId?: string
  /** Номер попытки запроса внутри хода, начиная с 1. */
  readonly attempt: number
}

/** Параметры чтения запросов к модели из trace-бандлов одного диалога. */
export interface ReadRolloutTraceRequestsOptions {
  /** `CODEX_HOME` конфигурации агента: бандлы лежат в `<homeDirectory>/rollout-traces`. */
  readonly homeDirectory: string
  /** id диалога Local AI (он же `thread_id` Codex). */
  readonly threadId: string
  /** Сколько последних запросов вернуть; по умолчанию 20, максимум 100. */
  readonly limit?: number
  /** Куда сообщать о битых бандлах и payload'ах; по умолчанию `console.warn`. */
  readonly warn?: (message: string) => void
}

/** Манифест trace-бандла Codex (нужные для чтения поля). */
interface TraceBundleManifest {
  readonly trace_id?: unknown
  readonly raw_event_log?: unknown
  readonly payloads_dir?: unknown
}

/** Событие `trace.jsonl`, нужное для восстановления запроса к модели. */
interface TraceInferenceEvent {
  readonly traceId: string
  readonly seq: number
  readonly timeMs: number
  readonly id: string
  readonly turnId?: string
  readonly payloadId: string
  readonly shard: number
  readonly payloadsDirectory: string
  attempt?: number
}

/** Запись шарда `payloads/NNNNNN.zst` до разбора тела. */
interface ShardRecord {
  readonly id: string
  readonly body: string
}

/** Читает последние запросы к модели одного диалога из trace-бандлов Codex. */
export async function readRolloutTraceRequests(
  options: ReadRolloutTraceRequestsOptions,
): Promise<readonly CoreCodexInferenceRequest[]> {
  const warn = options.warn ?? ((message: string) => console.warn(message))
  const limit = normalizeTraceLimit(options.limit)
  const tracesRoot = join(options.homeDirectory, 'rollout-traces')
  const bundles = await listTraceBundles(tracesRoot, options.threadId)

  const events: TraceInferenceEvent[] = []
  for (const bundle of bundles) {
    try {
      events.push(
        ...(await readBundleInferenceEvents(bundle, options.threadId)),
      )
    } catch (error) {
      warn(
        `Не удалось прочитать trace-бандл ${bundle}: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }

  events.sort(compareTraceEvents)
  assignAttempts(events)
  const selected = events.slice(Math.max(0, events.length - limit))

  const shards = new Map<string, Promise<readonly ShardRecord[] | null>>()
  const requests: CoreCodexInferenceRequest[] = []

  for (const event of selected) {
    const shardPath = join(
      event.payloadsDirectory,
      `${String(event.shard).padStart(6, '0')}.zst`,
    )

    let shard = shards.get(shardPath)
    if (shard === undefined) {
      shard = readShardRecords(shardPath, warn)
      shards.set(shardPath, shard)
    }
    const records = await shard
    if (records === null) {
      continue
    }
    const record = records.find((item) => item.id === event.payloadId)
    if (record === undefined) {
      warn(
        `В шарде ${shardPath} нет payload'а ${event.payloadId} для запроса ${event.id}`,
      )
      continue
    }
    if (parseJsonText(record.body) === undefined) {
      warn(
        `Payload ${event.payloadId} запроса ${event.id} не является корректным JSON`,
      )
      continue
    }
    requests.push({
      id: event.id,
      traceId: event.traceId,
      createdAt: new Date(event.timeMs).toISOString(),
      body: record.body,
      ...(event.turnId === undefined ? {} : { turnId: event.turnId }),
      attempt: event.attempt ?? 1,
    })
  }

  return requests
}

/** Ограничивает число запросов к модели: по умолчанию 20, не больше 100. */
export function normalizeTraceLimit(raw: number | undefined): number {
  if (raw === undefined || !Number.isFinite(raw)) {
    return DEFAULT_INFERENCE_REQUESTS_LIMIT
  }
  return Math.min(Math.max(Math.trunc(raw), 1), MAX_INFERENCE_REQUESTS_LIMIT)
}

/** Параметры поиска trace-бандлов одного диалога. */
export interface RolloutTraceBundlesOptions {
  /** `CODEX_HOME` конфигурации агента: бандлы лежат в `<homeDirectory>/rollout-traces`. */
  readonly homeDirectory: string
  /** id диалога Local AI (он же `thread_id` Codex). */
  readonly threadId: string
}

/** Проверяет, есть ли у диалога хотя бы один записанный trace-бандл Codex. */
export async function hasRolloutTraceBundles(
  options: RolloutTraceBundlesOptions,
): Promise<boolean> {
  const bundles = await listTraceBundles(
    join(options.homeDirectory, 'rollout-traces'),
    options.threadId,
  )

  return bundles.length > 0
}

/** Находит каталоги бандлов `trace-<trace_id>-<thread_id>` одного диалога. */
async function listTraceBundles(
  tracesRoot: string,
  threadId: string,
): Promise<readonly string[]> {
  let entries: Dirent[]
  try {
    entries = await readdir(tracesRoot, { withFileTypes: true })
  } catch {
    return []
  }
  const suffix = `-${threadId}`
  return entries
    .filter(
      (entry) =>
        entry.isDirectory() &&
        entry.name.startsWith('trace-') &&
        entry.name.endsWith(suffix),
    )
    .map((entry) => join(tracesRoot, entry.name))
}

/** Извлекает `trace_id` из имени бандла `trace-<trace_id>-<thread_id>`. */
function traceIdFromBundleName(
  bundleDirectory: string,
  threadId: string,
): string {
  const name = bundleDirectory.split(/[\\/]/).pop() ?? ''
  const suffix = `-${threadId}`
  if (name.startsWith('trace-') && name.endsWith(suffix)) {
    return name.slice('trace-'.length, name.length - suffix.length)
  }
  return name
}

/** Читает бандл и возвращает его события `inference_started`. */
async function readBundleInferenceEvents(
  bundleDirectory: string,
  threadId: string,
): Promise<readonly TraceInferenceEvent[]> {
  const manifest = await readManifest(bundleDirectory)
  const traceId =
    typeof manifest?.trace_id === 'string' && manifest.trace_id.length > 0
      ? manifest.trace_id
      : traceIdFromBundleName(bundleDirectory, threadId)

  const logFile =
    typeof manifest?.raw_event_log === 'string'
      ? manifest.raw_event_log
      : 'trace.jsonl'

  const payloadsDirectory = join(
    bundleDirectory,
    typeof manifest?.payloads_dir === 'string'
      ? manifest.payloads_dir
      : 'payloads',
  )

  const text = await readFile(join(bundleDirectory, logFile), 'utf8')
  const events: TraceInferenceEvent[] = []

  for (const line of text.split('\n')) {
    if (line.trim().length === 0) {
      continue
    }
    const parsed = parseJsonText(line)
    if (!isRecord(parsed)) {
      continue
    }
    const payload = parsed.payload
    if (!isRecord(payload) || payload.type !== 'inference_started') {
      continue
    }
    const eventThreadId = stringField(payload, 'thread_id')
    if (eventThreadId !== undefined && eventThreadId !== threadId) {
      continue
    }
    const id = stringField(payload, 'inference_call_id')
    const requestPayload = payload.request_payload
    if (id === undefined || !isRecord(requestPayload)) {
      continue
    }
    const payloadId = stringField(requestPayload, 'raw_payload_id')
    if (payloadId === undefined) {
      continue
    }
    const shard =
      typeof requestPayload.shard === 'number' &&
      Number.isInteger(requestPayload.shard) &&
      requestPayload.shard > 0
        ? requestPayload.shard
        : 1

    const timeMs =
      typeof parsed.wall_time_unix_ms === 'number'
        ? parsed.wall_time_unix_ms
        : 0

    const seq = typeof parsed.seq === 'number' ? parsed.seq : 0
    const turnId = stringField(payload, 'codex_turn_id')

    events.push({
      traceId,
      seq,
      timeMs,
      id,
      ...(turnId === undefined ? {} : { turnId }),
      payloadId,
      shard,
      payloadsDirectory,
    })
  }

  return events
}

/** Читает и разбирает `manifest.json` бандла; отсутствие файла не ошибка. */
async function readManifest(
  bundleDirectory: string,
): Promise<TraceBundleManifest | undefined> {
  try {
    const parsed = parseJsonText(
      await readFile(join(bundleDirectory, 'manifest.json'), 'utf8'),
    )

    return isRecord(parsed) ? (parsed as TraceBundleManifest) : undefined
  } catch {
    return undefined
  }
}

/** Сравнивает события по времени, при равенстве — по номеру в журнале. */
function compareTraceEvents(
  left: TraceInferenceEvent,
  right: TraceInferenceEvent,
): number {
  if (left.timeMs !== right.timeMs) {
    return left.timeMs - right.timeMs
  }
  if (left.seq !== right.seq) {
    return left.seq - right.seq
  }
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0
}

/** Нумерует попытки запросов внутри одного хода Codex. */
function assignAttempts(events: readonly TraceInferenceEvent[]): void {
  const counters = new Map<string, number>()
  for (const event of events) {
    const key = event.turnId ?? event.id
    const next = (counters.get(key) ?? 0) + 1
    counters.set(key, next)
    event.attempt = next
  }
}

/** Читает zstd-шард и возвращает его записи; при ошибке пишет предупреждение. */
async function readShardRecords(
  shardPath: string,
  warn: (message: string) => void,
): Promise<readonly ShardRecord[] | null> {
  try {
    const compressed = await readFile(shardPath)
    return parseShard(zstdDecompressSync(compressed))
  } catch (error) {
    warn(
      `Не удалось прочитать шард ${shardPath}: ${error instanceof Error ? error.message : String(error)}`,
    )
    return null
  }
}

/**
 * Разбирает распакованный шард: подряд идущие записи
 * `u16 LE длина id | u64 LE длина тела | id | тело`.
 */
function parseShard(buffer: Buffer): readonly ShardRecord[] {
  const records: ShardRecord[] = []
  let offset = 0
  while (offset + 10 <= buffer.length) {
    const idLength = buffer.readUInt16LE(offset)
    const bodyLength = Number(buffer.readBigUInt64LE(offset + 2))
    const bodyOffset = offset + 10 + idLength
    if (bodyOffset + bodyLength > buffer.length) {
      break
    }
    const id = buffer.subarray(offset + 10, bodyOffset).toString('utf8')
    const body = buffer
      .subarray(bodyOffset, bodyOffset + bodyLength)
      .toString('utf8')

    records.push({ id, body })
    offset = bodyOffset + bodyLength
  }
  return records
}

/** Разбирает JSON, возвращая undefined вместо исключения. */
function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Проверяет, что значение является JSON-объектом. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Читает непустую строку из объекта. */
function stringField(
  record: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = record[key]
  return typeof value === 'string' && value.length > 0 ? value : undefined
}
