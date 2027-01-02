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
  readonly tokensUsed: number
}

/** Поле сортировки диалогов агента. */
export type CoreAgentDialogSortField =
  'updatedAt' | 'createdAt' | 'tokensUsed' | 'title'

/** Направление сортировки диалогов агента. */
export type CoreAgentDialogSortDirection = 'asc' | 'desc'

/** Сортировка списка диалогов агента: задаётся вызывающей стороной явно. */
export interface CoreAgentDialogSort {
  readonly field: CoreAgentDialogSortField
  readonly direction: CoreAgentDialogSortDirection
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

/** Разобранная страница ответа Codex `thread/turns/list`. */
export interface CoreCodexTurnsPage {
  readonly turns: readonly unknown[]
  readonly nextCursor: string | null
}

/** Разбирает ответ Codex `thread/turns/list` в ходы и курсор следующей страницы. */
export function mapCoreCodexTurnsList(result: unknown): CoreCodexTurnsPage {
  if (!isRecord(result) || !Array.isArray(result.data)) {
    throw new Error('Ответ Codex на thread/turns/list не содержит массива data')
  }
  const nextCursor =
    typeof result.nextCursor === 'string' && result.nextCursor.length > 0
      ? result.nextCursor
      : null

  return { turns: result.data, nextCursor }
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
    tokensUsed: 0,
  }
}

/** Ключ сортировки диалога: значение выбранного поля треда. */
function dialogSortKey(
  thread: CoreCodexThreadSummary,
  field: CoreAgentDialogSortField,
): string | number {
  switch (field) {
    case 'updatedAt':
      return thread.updatedAt
    case 'createdAt':
      return thread.createdAt
    case 'tokensUsed':
      return thread.tokensUsed
    case 'title':
      return (thread.title ?? thread.preview).toLowerCase()
  }
}

/** Сравнивает два ключа одного поля: числа — численно, строки — по коду символов. */
function compareSortKeys(
  left: string | number,
  right: string | number,
): number {
  if (left === right) {
    return 0
  }
  if (typeof left === 'number' && typeof right === 'number') {
    return left < right ? -1 : 1
  }
  return String(left) < String(right) ? -1 : 1
}

/** Сравнивает диалоги по выбранному полю и направлению; при равенстве — по id по возрастанию. */
function compareDialogs(
  left: CoreCodexThreadSummary,
  right: CoreCodexThreadSummary,
  sort: CoreAgentDialogSort,
): number {
  const order = compareSortKeys(
    dialogSortKey(left, sort.field),
    dialogSortKey(right, sort.field),
  )

  if (order !== 0) {
    return sort.direction === 'asc' ? order : -order
  }
  if (left.id === right.id) {
    return 0
  }
  return left.id < right.id ? -1 : 1
}

/** Треды одного агента для отбора диалогов: id агента и прочитанные треды. */
export interface CoreAgentDialogSource {
  readonly agentId: string
  readonly threads: readonly CoreCodexThreadSummary[]
}

/** Диалог агента: сводка треда и id агента-владельца. */
export interface CoreAgentDialog extends CoreCodexThreadSummary {
  readonly agentId: string
}

/** Параметры выборки диалогов: необязательный фильтр по агенту, сортировка и страница. */
export interface CoreAgentDialogsQuery {
  /** Только диалоги этого агента; без значения — диалоги всех агентов. */
  readonly agentId?: string
  readonly sort: CoreAgentDialogSort
  /** Смещение страницы: отрицательное значение считается нулём. */
  readonly offset?: number
  /** Размер страницы; без значения — все оставшиеся диалоги. */
  readonly limit?: number
}

/**
 * Отбирает диалоги агентов: треды с originator агента без субагентских ответвлений,
 * опционально только одного агента, сортирует по явно переданным полю и направлению
 * и отдаёт страницу `offset`/`limit` после сортировки.
 */
export function selectAgentDialogs(
  sources: readonly CoreAgentDialogSource[],
  query: CoreAgentDialogsQuery,
): readonly CoreAgentDialog[] {
  const selected = sources
    .filter(
      (source) =>
        query.agentId === undefined || source.agentId === query.agentId,
    )
    .flatMap((source) =>
      source.threads
        .filter((thread) => isAgentDialogThread(thread, source.agentId))
        .map((thread) => ({ ...thread, agentId: source.agentId })),
    )
    .sort((left, right) => compareDialogs(left, right, query.sort))

  const offset = Math.max(0, Math.trunc(query.offset ?? 0))
  if (query.limit === undefined) {
    return selected.slice(offset)
  }
  return selected.slice(offset, offset + Math.max(0, Math.trunc(query.limit)))
}

/** Роль автора сообщения в истории диалога агента. */
export type CoreCodexThreadMessageRole = 'user' | 'assistant'

/** Сообщение переписки в треде Codex для истории диалога агента. */
export interface CoreCodexThreadMessage {
  readonly role: CoreCodexThreadMessageRole
  readonly text: string
  readonly createdAt: string
}

/** Тред Codex: сводка для списка диалогов и сообщения переписки. */
export interface CoreCodexThreadDetails {
  readonly thread: CoreCodexThreadSummary
  readonly messages: readonly CoreCodexThreadMessage[]
  /** Предупреждение, если часть истории не удалось прочитать. */
  readonly warning?: string
}

/** Переводит unix-миллисекунды Codex в ISO-строку; null — значение некорректно. */
function unixMillisecondsToIso(value: unknown): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null
  }
  return new Date(value).toISOString()
}

/** Собирает текст пользовательского сообщения из текстовых частей `UserInput`. */
function userMessageText(item: Record<string, unknown>): string | null {
  if (!Array.isArray(item.content)) {
    return null
  }
  const parts: string[] = []
  for (const part of item.content) {
    if (
      isRecord(part) &&
      part.type === 'text' &&
      typeof part.text === 'string'
    ) {
      parts.push(part.text)
    }
  }
  const text = parts.join('\n')
  return text.trim().length === 0 ? null : text
}

/** Возвращает текст сообщения ассистента; пустой текст пропускается. */
function agentMessageText(item: Record<string, unknown>): string | null {
  if (typeof item.text !== 'string' || item.text.trim().length === 0) {
    return null
  }
  return item.text
}

/** Возвращает время хода в ISO из unix-секунд; null — меток хода нет. */
function turnCreatedAt(turn: Record<string, unknown>): string | null {
  return unixSecondsToIso(turn.startedAt) ?? unixSecondsToIso(turn.completedAt)
}

/** Возвращает время элемента треда: метки элемента, затем хода, затем общий fallback. */
function itemCreatedAt(
  item: Record<string, unknown>,
  turnTime: string | null,
  fallbackCreatedAt: string,
): string {
  return (
    unixMillisecondsToIso(item.startedAtMs) ??
    unixMillisecondsToIso(item.completedAtMs) ??
    turnTime ??
    fallbackCreatedAt
  )
}

/** Разбирает ход Codex в сообщения переписки: инструменты и reasoning не включаются. */
function mapTurnMessages(
  turn: unknown,
  fallbackCreatedAt: string,
): CoreCodexThreadMessage[] {
  if (!isRecord(turn) || !Array.isArray(turn.items)) {
    return []
  }
  const turnTime = turnCreatedAt(turn)
  const messages: CoreCodexThreadMessage[] = []
  for (const item of turn.items) {
    if (!isRecord(item)) {
      continue
    }
    if (item.type === 'userMessage') {
      const text = userMessageText(item)
      if (text !== null) {
        messages.push({
          role: 'user',
          text,
          createdAt: itemCreatedAt(item, turnTime, fallbackCreatedAt),
        })
      }
      continue
    }
    if (item.type === 'agentMessage') {
      const text = agentMessageText(item)
      if (text !== null) {
        messages.push({
          role: 'assistant',
          text,
          createdAt: itemCreatedAt(item, turnTime, fallbackCreatedAt),
        })
      }
    }
  }
  return messages
}

/** Сортирует сообщения по времени по возрастанию, сохраняя порядок Codex при равенстве. */
function sortMessages(
  messages: CoreCodexThreadMessage[],
): CoreCodexThreadMessage[] {
  return messages.sort((left, right) => {
    if (left.createdAt === right.createdAt) {
      return 0
    }
    return left.createdAt < right.createdAt ? -1 : 1
  })
}

/** Разбирает ходы треда Codex в сообщения переписки по времени по возрастанию. */
export function mapCoreCodexThreadMessages(
  turns: unknown,
  fallbackCreatedAt: string,
): readonly CoreCodexThreadMessage[] {
  if (!Array.isArray(turns)) {
    return []
  }
  const messages = turns.flatMap((turn) =>
    mapTurnMessages(turn, fallbackCreatedAt),
  )

  return sortMessages(messages)
}

/** Разбирает ответ Codex `thread/read` в метаданные треда и сообщения переписки. */
export function mapCoreCodexThreadRead(
  result: unknown,
): CoreCodexThreadDetails {
  if (!isRecord(result) || !isRecord(result.thread)) {
    throw new Error('Ответ Codex на thread/read не содержит объекта thread')
  }
  const thread = mapThread(result.thread)
  if (thread === null) {
    throw new Error('Ответ Codex на thread/read содержит некорректный тред')
  }
  return {
    thread,
    messages: mapCoreCodexThreadMessages(result.thread.turns, thread.updatedAt),
  }
}

/** Проверяет, что тред принадлежит агенту: его originator и не субагентское ответвление. */
export function isAgentDialogThread(
  thread: CoreCodexThreadSummary,
  agentId: string,
): boolean {
  return (
    thread.originator === codexAgentOriginator(agentId) &&
    thread.parentThreadId === null
  )
}

/**
 * Оставляет последние `limit` сообщений переписки, сохраняя порядок по времени
 * по возрастанию; без лимита возвращаются все сообщения.
 */
export function selectCoreCodexThreadMessages(
  messages: readonly CoreCodexThreadMessage[],
  limit?: number,
): readonly CoreCodexThreadMessage[] {
  if (limit === undefined) {
    return messages
  }
  const count = Math.max(0, Math.trunc(limit))
  return count === 0 ? [] : messages.slice(-count)
}
