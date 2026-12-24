/** Модель, доступная у выбранного OpenAI-совместимого провайдера. */
export interface AgentProviderModel {
  readonly id: string
  readonly name: string
  readonly contextLength?: number
}

/** Результат загрузки каталога моделей провайдера. */
export interface AgentProviderModelCatalog {
  readonly models: readonly AgentProviderModel[]
  readonly error?: string
}

/** Вход запроса каталога моделей по параметрам подключения провайдера. */
export interface ProviderModelsRequest {
  readonly baseUrl: string
  readonly envKey?: string
}

/** Параметры сервиса каталога моделей. */
export interface ProviderModelServiceOptions {
  readonly fetchImpl?: typeof fetch
  readonly environment?: NodeJS.ProcessEnv
  readonly cacheTtlMs?: number
  readonly now?: () => number
}

/** Ошибка входных параметров запроса каталога моделей. */
export class ProviderModelServiceError extends Error {
  readonly code = 'provider_models_invalid'

  /** Сохраняет сообщение для GraphQL-клиента. */
  constructor(message: string) {
    super(message)
    this.name = 'ProviderModelServiceError'
  }
}

interface CacheEntry {
  readonly expiresAt: number
  readonly catalog: AgentProviderModelCatalog
}

/** Проверяет, что произвольное значение является объектом. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Извлекает массив моделей из ответа OpenAI-совместимого API. */
function extractModels(payload: unknown): readonly Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter(isRecord)
  }
  if (!isRecord(payload)) {
    return []
  }
  const raw = payload.data ?? payload.models
  return Array.isArray(raw) ? raw.filter(isRecord) : []
}

/** Проверяет, что запись каталога относится к чат-модели, а не к медиа или эмбеддингам. */
function isChatModel(raw: Record<string, unknown>): boolean {
  if (typeof raw.type === 'string') {
    return raw.type === 'chat' || raw.type === 'language' || raw.type === 'text'
  }
  const architecture = raw.architecture
  if (isRecord(architecture)) {
    const output = architecture.output_modalities
    if (Array.isArray(output) && output.length > 0) {
      return output.includes('text')
    }
  }
  return true
}

/** Преобразует запись провайдера в модель для автокомплита. */
function toProviderModel(
  raw: Record<string, unknown>,
): AgentProviderModel | undefined {
  if (!isChatModel(raw)) {
    return undefined
  }
  const id = typeof raw.id === 'string' ? raw.id.trim() : ''
  if (id.length === 0) {
    return undefined
  }
  const rawName = typeof raw.name === 'string' ? raw.name.trim() : ''
  const contextLength =
    typeof raw.context_length === 'number' &&
    Number.isFinite(raw.context_length)
      ? raw.context_length
      : undefined

  return {
    id,
    name: rawName.length > 0 ? rawName : id,
    ...(contextLength === undefined ? {} : { contextLength }),
  }
}

/** Параметры поиска рабочего окна модели в каталоге провайдера. */
export interface ProviderModelWindowRequest {
  readonly baseUrl: string
  readonly envKey?: string
  readonly model?: string
}

/** Доля паспортного окна, которую Codex считает рабочей (usable). */
const USABLE_CONTEXT_WINDOW_PERCENT = 95

/**
 * Возвращает рабочее окно модели из каталога провайдера (95% `context_length`)
 * или null, если модель не найдена либо каталог недоступен.
 */
export async function resolveProviderModelContextWindow(
  service: ProviderModelService,
  request: ProviderModelWindowRequest,
): Promise<number | null> {
  if (request.model === undefined || request.model.trim().length === 0) {
    return null
  }
  try {
    const catalog = await service.list({
      baseUrl: request.baseUrl,
      ...(request.envKey === undefined ? {} : { envKey: request.envKey }),
    })

    const model = catalog.models.find((item) => item.id === request.model)
    if (model?.contextLength === undefined) {
      return null
    }
    return Math.floor(
      (model.contextLength * USABLE_CONTEXT_WINDOW_PERCENT) / 100,
    )
  } catch {
    return null
  }
}

/** Загружает и кэширует список моделей OpenAI-совместимых провайдеров. */
export class ProviderModelService {
  private readonly fetchImpl: typeof fetch
  private readonly environment: NodeJS.ProcessEnv
  private readonly cacheTtlMs: number
  private readonly now: () => number
  private readonly cache = new Map<string, CacheEntry>()

  /** Сохраняет реализации сети, окружения и времени для тестируемости. */
  constructor(options: ProviderModelServiceOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? fetch
    this.environment = options.environment ?? process.env
    this.cacheTtlMs = options.cacheTtlMs ?? 5 * 60_000
    this.now = options.now ?? Date.now
  }

  /** Возвращает доступные чат-модели провайдера или понятную ошибку без падения интерфейса. */
  async list(
    request: ProviderModelsRequest,
  ): Promise<AgentProviderModelCatalog> {
    const baseUrl = this.normalizeBaseUrl(request.baseUrl)
    const envKey = request.envKey?.trim() || undefined
    const cacheKey = `${baseUrl}|${envKey ?? ''}`
    const cached = this.cache.get(cacheKey)
    if (cached !== undefined && cached.expiresAt > this.now()) {
      return cached.catalog
    }

    const apiKey = envKey === undefined ? undefined : this.environment[envKey]
    let catalog: AgentProviderModelCatalog
    try {
      const response = await this.fetchImpl(`${baseUrl}/models`, {
        headers: {
          accept: 'application/json',
          ...(apiKey === undefined || apiKey.length === 0
            ? {}
            : { authorization: `Bearer ${apiKey}` }),
        },
        signal: AbortSignal.timeout(10_000),
      })

      if (!response.ok) {
        catalog = {
          models: [],
          error: `Провайдер вернул HTTP ${String(response.status)} при загрузке моделей`,
        }
      } else {
        const payload: unknown = await response.json()
        const models = extractModels(payload)
          .map(toProviderModel)
          .filter((model): model is AgentProviderModel => model !== undefined)
          .sort((left, right) => left.name.localeCompare(right.name, 'ru'))

        catalog = { models }
      }
    } catch (error) {
      catalog = {
        models: [],
        error: `Не удалось загрузить список моделей: ${
          error instanceof Error ? error.message : String(error)
        }`,
      }
    }

    if (catalog.error === undefined) {
      this.cache.set(cacheKey, {
        expiresAt: this.now() + this.cacheTtlMs,
        catalog,
      })
    }
    return catalog
  }

  /** Проверяет и нормализует базовый URL провайдера. */
  private normalizeBaseUrl(raw: string): string {
    const trimmed = raw.trim()
    if (trimmed.length === 0) {
      throw new ProviderModelServiceError('Укажите базовый URL провайдера')
    }
    let url: URL
    try {
      url = new URL(trimmed)
    } catch {
      throw new ProviderModelServiceError('Некорректный базовый URL провайдера')
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new ProviderModelServiceError(
        'Базовый URL провайдера должен начинаться с http:// или https://',
      )
    }
    return trimmed.replace(/\/+$/, '')
  }
}
