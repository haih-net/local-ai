import type { Dirent } from 'node:fs'
import { readdir, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'

/** Сколько дней хранить trace-бандлы по умолчанию. */
export const DEFAULT_ROLLOUT_TRACE_RETENTION_DAYS = 7

/** Предельный суммарный объём trace-бандлов на один `CODEX_HOME`, байт. */
export const DEFAULT_ROLLOUT_TRACE_MAX_BYTES = 200 * 1024 * 1024

/** Интервал фоновой чистки trace-бандлов: раз в сутки. */
export const ROLLOUT_TRACE_RETENTION_INTERVAL_MS = 24 * 60 * 60 * 1_000

/** Переменная окружения с числом дней хранения trace-бандлов. */
export const ROLLOUT_TRACE_RETENTION_DAYS_ENV =
  'LOCAL_AI_ROLLOUT_TRACE_RETENTION_DAYS'

/** Переменная окружения с предельным объёмом trace-бандлов на `CODEX_HOME`. */
export const ROLLOUT_TRACE_MAX_BYTES_ENV = 'LOCAL_AI_ROLLOUT_TRACE_MAX_BYTES'

/** Ограничения хранения trace-бандлов: возраст и суммарный объём на `CODEX_HOME`. */
export interface RolloutTraceRetentionLimits {
  readonly maxAgeMs: number
  readonly maxBytes: number
}

/** Параметры одного прохода чистки trace-бандлов. */
export interface PruneRolloutTracesOptions {
  readonly limits?: RolloutTraceRetentionLimits
  readonly now?: () => Date
  readonly warn?: (message: string) => void
}

/** Итог прохода чистки trace-бандлов в одном `CODEX_HOME`. */
export interface RolloutTracePruneResult {
  readonly removedBundles: number
  readonly removedBytes: number
  readonly keptBundles: number
  readonly keptBytes: number
}

/** Параметры фоновой чистки trace-бандлов всех конфигураций. */
export interface RolloutTraceRetentionSchedulerOptions extends PruneRolloutTracesOptions {
  /** Возвращает `CODEX_HOME` всех конфигураций Codex на момент прохода. */
  readonly listHomeDirectories: () =>
    Promise<readonly string[]> | readonly string[]
  readonly intervalMs?: number
}

interface BundleInfo {
  readonly path: string
  readonly bytes: number
  readonly newestMtimeMs: number
}

/** Читает ограничения хранения из окружения сервера с безопасными значениями по умолчанию. */
export function resolveRolloutTraceRetentionLimits(
  environment: NodeJS.ProcessEnv = process.env,
): RolloutTraceRetentionLimits {
  const days = parsePositiveNumber(
    environment[ROLLOUT_TRACE_RETENTION_DAYS_ENV],
  )

  const maxBytes = parsePositiveNumber(environment[ROLLOUT_TRACE_MAX_BYTES_ENV])

  return {
    maxAgeMs:
      days === undefined
        ? DEFAULT_ROLLOUT_TRACE_RETENTION_DAYS * 24 * 60 * 60 * 1_000
        : days * 24 * 60 * 60 * 1_000,
    maxBytes:
      maxBytes === undefined ? DEFAULT_ROLLOUT_TRACE_MAX_BYTES : maxBytes,
  }
}

/**
 * Удаляет trace-бандлы старше `maxAgeMs`, затем самые старые, пока суммарный
 * объём бандлов `CODEX_HOME` не уложится в `maxBytes`.
 */
export async function pruneRolloutTraces(
  homeDirectory: string,
  options: PruneRolloutTracesOptions = {},
): Promise<RolloutTracePruneResult> {
  const limits = options.limits ?? resolveRolloutTraceRetentionLimits()
  const nowMs = (options.now ?? (() => new Date()))().getTime()
  const warn = options.warn ?? ((message: string) => console.warn(message))
  const bundles = await listBundleInfo(
    join(homeDirectory, 'rollout-traces'),
    warn,
  )

  let removedBundles = 0
  let removedBytes = 0
  let keptBundles = 0
  let keptBytes = 0
  const survivors: BundleInfo[] = []

  for (const bundle of bundles) {
    if (nowMs - bundle.newestMtimeMs > limits.maxAgeMs) {
      if (await removeBundle(bundle, warn)) {
        removedBundles += 1
        removedBytes += bundle.bytes
      }
      continue
    }
    survivors.push(bundle)
    keptBundles += 1
    keptBytes += bundle.bytes
  }

  survivors.sort((left, right) => left.newestMtimeMs - right.newestMtimeMs)
  while (keptBytes > limits.maxBytes && survivors.length > 0) {
    const bundle = survivors.shift()
    if (bundle === undefined) {
      break
    }
    if (await removeBundle(bundle, warn)) {
      removedBundles += 1
      removedBytes += bundle.bytes
      keptBundles -= 1
      keptBytes -= bundle.bytes
    }
  }

  return { removedBundles, removedBytes, keptBundles, keptBytes }
}

/**
 * Запускает фоновую чистку trace-бандлов: проход сразу и далее раз в сутки.
 * Возвращает функцию остановки; ошибки чистки не роняют сервер.
 */
export function startRolloutTraceRetention(
  options: RolloutTraceRetentionSchedulerOptions,
): () => void {
  const warn = options.warn ?? ((message: string) => console.warn(message))
  const intervalMs = options.intervalMs ?? ROLLOUT_TRACE_RETENTION_INTERVAL_MS

  /** Выполняет проход по всем известным `CODEX_HOME`. */
  const run = async (): Promise<void> => {
    let homeDirectories: readonly string[]
    try {
      homeDirectories = [...new Set(await options.listHomeDirectories())]
    } catch (error) {
      warn(
        `Не удалось получить список CODEX_HOME для ретеншна trace-бандлов: ${error instanceof Error ? error.message : String(error)}`,
      )
      return
    }

    for (const homeDirectory of homeDirectories) {
      try {
        await pruneRolloutTraces(homeDirectory, {
          ...(options.limits === undefined ? {} : { limits: options.limits }),
          ...(options.now === undefined ? {} : { now: options.now }),
          warn,
        })
      } catch (error) {
        warn(
          `Не удалось выполнить ретеншн trace-бандлов в ${homeDirectory}: ${error instanceof Error ? error.message : String(error)}`,
        )
      }
    }
  }

  void run()
  const timer = setInterval(() => {
    void run()
  }, intervalMs)

  timer.unref()

  return () => clearInterval(timer)
}

/** Перечисляет бандлы каталога `rollout-traces` с их размером и свежестью. */
async function listBundleInfo(
  tracesRoot: string,
  warn: (message: string) => void,
): Promise<readonly BundleInfo[]> {
  let entries: Dirent[]
  try {
    entries = await readdir(tracesRoot, { withFileTypes: true })
  } catch {
    return []
  }

  const bundles: BundleInfo[] = []
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith('trace-')) {
      continue
    }
    const path = join(tracesRoot, entry.name)
    const measured = await measureBundle(path, warn)
    if (measured === undefined) {
      continue
    }
    bundles.push({ path, ...measured })
  }
  return bundles
}

/** Считает суммарный объём бандла и время последнего изменения его файлов. */
async function measureBundle(
  path: string,
  warn: (message: string) => void,
): Promise<
  { readonly bytes: number; readonly newestMtimeMs: number } | undefined
> {
  try {
    let bytes = 0
    let newestMtimeMs = 0
    const entries: Dirent[] = await readdir(path, { withFileTypes: true })
    for (const entry of entries) {
      const entryPath = join(path, entry.name)
      if (entry.isDirectory()) {
        const nested = await measureBundle(entryPath, warn)
        if (nested === undefined) {
          continue
        }
        bytes += nested.bytes
        newestMtimeMs = Math.max(newestMtimeMs, nested.newestMtimeMs)
        continue
      }
      const fileStat = await stat(entryPath)
      bytes += fileStat.size
      newestMtimeMs = Math.max(newestMtimeMs, fileStat.mtimeMs)
    }
    return { bytes, newestMtimeMs }
  } catch (error) {
    warn(
      `Не удалось измерить trace-бандл ${path}: ${error instanceof Error ? error.message : String(error)}`,
    )
    return undefined
  }
}

/** Удаляет бандл целиком; ошибка удаления не прерывает проход. */
async function removeBundle(
  bundle: BundleInfo,
  warn: (message: string) => void,
): Promise<boolean> {
  try {
    await rm(bundle.path, { recursive: true, force: true })
    return true
  } catch (error) {
    warn(
      `Не удалось удалить trace-бандл ${bundle.path}: ${error instanceof Error ? error.message : String(error)}`,
    )
    return false
  }
}

/** Разбирает положительное число из переменной окружения. */
function parsePositiveNumber(raw: string | undefined): number | undefined {
  const value = raw?.trim()
  if (value === undefined || value.length === 0) {
    return undefined
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
}
