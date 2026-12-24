/** Доля паспортного окна модели, которую адаптер считает рабочей. */
const USABLE_CONTEXT_WINDOW_PERCENT = 95

/** Время жизни записи кэша рабочего окна модели. */
const DEFAULT_CACHE_TTL_MS = 5 * 60_000

/** Короткий таймаут запроса каталога: окно не должно задерживать ход. */
const DEFAULT_TIMEOUT_MS = 3_000

/** Параметры подключения провайдера, по которым резолвится рабочее окно модели. */
export interface ContextWindowRequest {
  readonly providerId: string
  readonly baseUrl: string
  readonly model: string
  readonly apiKey?: string
}

/** Настройки резолвера окна: сеть, время и кэш подменяются в тестах. */
export interface ContextWindowResolverOptions {
  readonly fetchImpl?: typeof fetch
  readonly now?: () => number
  readonly cacheTtlMs?: number
  readonly timeoutMs?: number
}

/** Запись кэша с рабочим окном модели и сроком действия. */
interface ContextWindowCacheEntry {
  readonly expiresAt: number
  readonly window: number | null
}

/** Определяет рабочее окно модели по каталогу провайдера и кэширует результат в памяти. */
export class ContextWindowResolver {
  private readonly fetchImpl: typeof fetch
  private readonly now: () => number
  private readonly cacheTtlMs: number
  private readonly timeoutMs: number
  private readonly cache = new Map<string, ContextWindowCacheEntry>()

  /** Создаёт резолвер с необязательными подменами сети и времени. */
  constructor(options: ContextWindowResolverOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? fetch
    this.now = options.now ?? Date.now
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  }

  /** Возвращает рабочее окно модели или null, если каталог его не сообщает. */
  async resolve(
    request: ContextWindowRequest,
    signal: AbortSignal,
  ): Promise<number | null> {
    const cacheKey = `${request.providerId}|${request.baseUrl}|${request.model}`
    const cached = this.cache.get(cacheKey)
    if (cached !== undefined && cached.expiresAt > this.now()) {
      return cached.window
    }
    const contextLength = await this.loadContextLength(request, signal)
    if (contextLength === undefined) {
      return null
    }
    const window = contextLength === null ? null : usableWindow(contextLength)
    this.cache.set(cacheKey, {
      expiresAt: this.now() + this.cacheTtlMs,
      window,
    })
    return window
  }

  /** Загружает паспортное окно модели из источника, специфичного для провайдера. */
  private async loadContextLength(
    request: ContextWindowRequest,
    signal: AbortSignal,
  ): Promise<number | null | undefined> {
    try {
      switch (request.providerId) {
        case 'openrouter':
        case 'polza-ai': {
          const payload = await this.getJson(
            `${request.baseUrl}/models`,
            request.apiKey,
            signal,
          )

          if (payload === undefined) {
            return undefined
          }
          return (
            catalogContextLength(
              payload,
              request.model,
              request.providerId === 'polza-ai',
            ) ?? null
          )
        }
        case 'lm-studio': {
          const model = encodeURIComponent(request.model)
          const payload = await this.getJson(
            `${new URL(request.baseUrl).origin}/api/v0/models/${model}`,
            request.apiKey,
            signal,
          )

          if (payload === undefined) {
            return undefined
          }
          return isRecord(payload)
            ? (positiveNumber(payload.max_context_length) ?? null)
            : null
        }
        case 'ollama': {
          const payload = await this.getJson(
            `${new URL(request.baseUrl).origin}/api/ps`,
            request.apiKey,
            signal,
          )

          if (payload === undefined) {
            return undefined
          }
          return ollamaContextLength(payload, request.model) ?? null
        }
        default:
          return null
      }
    } catch {
      return undefined
    }
  }

  /** Запрашивает JSON каталога; ошибки, отмена и не-JSON дают undefined. */
  private async getJson(
    url: string,
    apiKey: string | undefined,
    signal: AbortSignal,
  ): Promise<unknown> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeoutMs)
    const forwardAbort = () => controller.abort(signal.reason)
    if (signal.aborted) {
      controller.abort(signal.reason)
    } else {
      signal.addEventListener('abort', forwardAbort, { once: true })
    }
    try {
      const response = await this.fetchImpl(url, {
        headers: {
          accept: 'application/json',
          ...(apiKey === undefined
            ? {}
            : { authorization: `Bearer ${apiKey}` }),
        },
        signal: controller.signal,
      })

      if (!response.ok) {
        await response.body?.cancel()
        return undefined
      }
      return (await response.json()) as unknown
    } catch {
      return undefined
    } finally {
      clearTimeout(timer)
      signal.removeEventListener('abort', forwardAbort)
    }
  }
}

/** Превращает паспортное окно в рабочее: 95% с округлением вниз. */
function usableWindow(contextLength: number): number {
  return Math.floor((contextLength * USABLE_CONTEXT_WINDOW_PERCENT) / 100)
}

/** Извлекает записи каталога моделей из OpenAI-совместимого ответа. */
function catalogEntries(payload: unknown): readonly Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter(isRecord)
  }
  if (!isRecord(payload)) {
    return []
  }
  const raw = payload.data ?? payload.models
  return Array.isArray(raw) ? raw.filter(isRecord) : []
}

/** Находит `context_length` модели в каталоге; у Polza допускает вложенные источники. */
function catalogContextLength(
  payload: unknown,
  model: string,
  allowNestedSources: boolean,
): number | undefined {
  const entry = catalogEntries(payload).find((item) => item.id === model)
  if (entry === undefined) {
    return undefined
  }
  const own = positiveNumber(entry.context_length)
  if (own !== undefined || !allowNestedSources) {
    return own
  }
  const topProvider = isRecord(entry.top_provider)
    ? entry.top_provider
    : undefined

  const fromTopProvider =
    topProvider === undefined
      ? undefined
      : positiveNumber(topProvider.context_length)

  if (fromTopProvider !== undefined) {
    return fromTopProvider
  }
  const providers = Array.isArray(entry.providers) ? entry.providers : []
  for (const provider of providers) {
    if (!isRecord(provider)) {
      continue
    }
    const value = positiveNumber(provider.context_length)
    if (value !== undefined) {
      return value
    }
  }
  return undefined
}

/** Находит `context_length` загруженного инстанса Ollama по имени модели. */
function ollamaContextLength(
  payload: unknown,
  model: string,
): number | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.models)) {
    return undefined
  }
  const entry = payload.models
    .filter(isRecord)
    .find((item) => matchesOllamaModel(item, model))

  return entry === undefined ? undefined : positiveNumber(entry.context_length)
}

/** Сопоставляет запись `/api/ps` с моделью, учитывая неявный тег `:latest`. */
function matchesOllamaModel(
  entry: Record<string, unknown>,
  model: string,
): boolean {
  const names = [entry.name, entry.model].filter(
    (name): name is string => typeof name === 'string',
  )

  return names.some((name) => name === model || name === `${model}:latest`)
}

/** Читает положительное конечное число из произвольного JSON-поля. */
function positiveNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : undefined
}

/** Проверяет произвольный JSON-объект перед чтением полей. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
