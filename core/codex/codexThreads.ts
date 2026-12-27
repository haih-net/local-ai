/** Префикс originator, который ядро Local AI передаёт Codex в `clientInfo.name`. */
const CORE_ORIGINATOR = 'local-ai-core'

/** Допустимые символы id агента в originator: значение должно быть валидным HTTP-заголовком. */
const ORIGINATOR_AGENT_ID = /^[A-Za-z0-9_.:-]+$/

/** Сводка треда Codex для списка диалогов агента. */
export interface CoreCodexThreadSummary {
  readonly id: string
  readonly title: string | null
  readonly preview: string
  readonly createdAt: string
  readonly updatedAt: string
  readonly originator: string | null
  readonly parentThreadId: string | null
}

/** Разобранная страница ответа Codex `thread/list`. */
export interface CoreCodexThreadPage {
  readonly threads: readonly CoreCodexThreadSummary[]
  readonly nextCursor: string | null
}

/**
 * Возвращает originator треда агента: `local-ai-core:<agentId>`, а без
 * корректного id — общий `local-ai-core` (как в `clientInfo.name`).
 */
export function codexAgentOriginator(agentId?: string): string {
  const normalized = agentId?.trim()
  if (
    normalized !== undefined &&
    normalized.length > 0 &&
    ORIGINATOR_AGENT_ID.test(normalized)
  ) {
    return `${CORE_ORIGINATOR}:${normalized}`
  }
  return CORE_ORIGINATOR
}

/** Проверяет, что значение является JSON-объектом. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Переводит unix-секунды Codex в ISO-строку; null — значение некорректно. */
function unixSecondsToIso(value: unknown): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null
  }
  return new Date(value * 1_000).toISOString()
}

/** Преобразует элемент `Thread` из `thread/list` в сводку; null — запись пропускается. */
function mapThread(raw: unknown): CoreCodexThreadSummary | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || raw.id.length === 0) {
    return null
  }
  const createdAt = unixSecondsToIso(raw.createdAt)
  const updatedAt = unixSecondsToIso(raw.updatedAt)
  if (createdAt === null || updatedAt === null) {
    return null
  }
  const name =
    typeof raw.name === 'string' && raw.name.trim().length > 0 ? raw.name : null

  return {
    id: raw.id,
    title: name,
    preview: typeof raw.preview === 'string' ? raw.preview : '',
    createdAt,
    updatedAt,
    originator: typeof raw.originator === 'string' ? raw.originator : null,
    parentThreadId:
      typeof raw.parentThreadId === 'string' ? raw.parentThreadId : null,
  }
}

/** Разбирает ответ Codex `thread/list` в сводки тредов и курсор следующей страницы. */
export function mapCoreCodexThreadList(result: unknown): CoreCodexThreadPage {
  if (!isRecord(result) || !Array.isArray(result.data)) {
    throw new Error('Ответ Codex на thread/list не содержит массива data')
  }
  const threads = result.data
    .map(mapThread)
    .filter((thread): thread is CoreCodexThreadSummary => thread !== null)

  const nextCursor =
    typeof result.nextCursor === 'string' && result.nextCursor.length > 0
      ? result.nextCursor
      : null

  return { threads, nextCursor }
}

/** Сравнивает диалоги по убыванию даты обновления, при равенстве — по id. */
function compareDialogs(
  left: CoreCodexThreadSummary,
  right: CoreCodexThreadSummary,
): number {
  if (left.updatedAt !== right.updatedAt) {
    return left.updatedAt < right.updatedAt ? 1 : -1
  }
  if (left.id === right.id) {
    return 0
  }
  return left.id < right.id ? -1 : 1
}

/**
 * Отбирает диалоги агента: треды с его originator без субагентских ответвлений,
 * сортирует по `updatedAt` desc и ограничивает выборку.
 */
export function selectAgentDialogs(
  threads: readonly CoreCodexThreadSummary[],
  agentId: string,
  limit?: number,
): readonly CoreCodexThreadSummary[] {
  const originator = codexAgentOriginator(agentId)
  const selected = threads
    .filter(
      (thread) =>
        thread.originator === originator && thread.parentThreadId === null,
    )
    .sort(compareDialogs)

  return limit === undefined ? selected : selected.slice(0, Math.max(0, limit))
}
