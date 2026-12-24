import type {
  AgentAdapter,
  AgentCapabilities,
  AgentError,
  AgentExecutionContext,
  AgentJsonValue,
  AgentTokenUsage,
  AgentTurnHandle,
  AgentTurnInput,
  AgentTurnResult,
} from '@local-ai/plugin-contracts/server'

import {
  ContextWindowResolver,
  type ContextWindowResolverOptions,
} from './ContextWindowResolver'

const DEFAULT_BASE_URLS: Readonly<Record<string, string>> = {
  openrouter: 'https://openrouter.ai/api/v1',
  'polza-ai': 'https://polza.ai/api/v1',
  'lm-studio': 'http://127.0.0.1:1234/v1',
  ollama: 'http://127.0.0.1:11434/v1',
}

const API_KEY_ENVIRONMENT: Readonly<Record<string, string>> = {
  openrouter: 'OPENROUTER_API_KEY',
  'polza-ai': 'POLZA_AI_API_KEY',
  'lm-studio': 'LM_STUDIO_API_KEY',
  ollama: 'OLLAMA_API_KEY',
}

/** Предельный размер одного SSE-кадра и всего потока ответа провайдера. */
const MAX_STREAM_BYTES = 1_048_576

/** Сетевые коды, при которых провайдер считается недоступным, а не вернувшим ошибку. */
const NETWORK_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EPIPE',
  'UND_ERR_SOCKET',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
])

/** Потоково исполняет один запрос к общему OpenAI-совместимому Chat Completions API. */
export class OpenAiCompatibleAdapter implements AgentAdapter {
  readonly id = 'openai-compatible'
  readonly capabilities: AgentCapabilities = {
    continuation: false,
    cancellation: true,
    toolCalls: false,
    approvals: false,
    userInput: false,
  }

  private readonly contextWindow: ContextWindowResolver

  /** Создаёт адаптер с резолвером рабочего окна модели; параметры нужны для подмены сети в тестах. */
  constructor(options: ContextWindowResolverOptions = {}) {
    this.contextWindow = new ContextWindowResolver(options)
  }

  /** Запускает HTTP-поток и возвращает управление отменой без раскрытия ключа в событиях. */
  async execute(
    input: AgentTurnInput,
    context: AgentExecutionContext,
  ): Promise<AgentTurnHandle> {
    const controller = new AbortController()
    let cancelled = false
    context.emit({
      type: 'turn_started',
      turnId: input.turnId,
      status: 'inProgress',
    })
    const completion = runCompletion(
      input,
      context,
      controller.signal,
      () => cancelled,
      this.contextWindow,
    )
      .catch((error: unknown): AgentTurnResult => {
        if (cancelled || isAbortError(error)) {
          return { status: 'cancelled' }
        }
        return {
          status: 'failed',
          error: normalizeAdapterFailure(error),
        }
      })
      .then((result) => {
        context.emit({
          type: 'turn_completed',
          turnId: input.turnId,
          status: result.status === 'succeeded' ? 'completed' : result.status,
        })
        return result
      })

    return {
      completion,
      cancel: async () => {
        cancelled = true
        controller.abort()
      },
      respond: async () => {
        throw new Error('Провайдер не поддерживает интерактивные запросы')
      },
    }
  }
}

/** Накопленное состояние одного вызова инструмента из фрагментов потока. */
interface ToolCallState {
  id?: string
  name: string
  arguments: string
}

/** Проверенные параметры подключения к выбранному провайдеру. */
interface ProviderRequest {
  readonly baseUrl: string
  readonly model: string
  readonly apiKey?: string
}

/** Состояние разбора одного потокового ответа провайдера. */
interface StreamState {
  readonly context: AgentExecutionContext
  readonly turnId: string
  finalText: string
  finishReason?: string
  done: boolean
  usage?: AgentTokenUsage
  readonly toolCalls: Map<number, ToolCallState>
}

/** Выполняет запрос и собирает SSE-части в итоговое сообщение агента. */
async function runCompletion(
  input: AgentTurnInput,
  context: AgentExecutionContext,
  signal: AbortSignal,
  isCancelled: () => boolean,
  contextWindow: ContextWindowResolver,
): Promise<AgentTurnResult> {
  const request = createRequest(input)
  const windowPromise = contextWindow.resolve(
    {
      providerId: input.providerId,
      baseUrl: request.baseUrl,
      model: request.model,
      ...(request.apiKey === undefined ? {} : { apiKey: request.apiKey }),
    },
    signal,
  )

  let response = await sendChatRequest(request, input.prompt, signal, true)
  if (isStreamOptionsRejected(response.status)) {
    await response.body?.cancel()
    response = await sendChatRequest(request, input.prompt, signal, false)
  }

  if (!response.ok) {
    const body = (await response.text()).slice(0, 4_000)
    return {
      status: 'failed',
      error: providerHttpError(response.status, body),
    }
  }
  if (response.body === null) {
    return failed('adapter_error', 'Провайдер не вернул поток ответа')
  }

  const decoder = new SseDataDecoder(MAX_STREAM_BYTES)
  const reader = response.body.getReader()
  const state: StreamState = {
    context,
    turnId: input.turnId,
    finalText: '',
    done: false,
    toolCalls: new Map(),
  }

  let totalBytes = 0

  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) {
        const trailing = decoder.finish()
        if (trailing !== undefined) {
          consumeSseData(trailing, state)
        }
        break
      }
      totalBytes += chunk.value.byteLength
      if (totalBytes > MAX_STREAM_BYTES) {
        await reader.cancel()
        return failed('limit_exceeded', 'Ответ провайдера превысил лимит')
      }
      for (const data of decoder.push(chunk.value)) {
        consumeSseData(data, state)
      }
    }
  } finally {
    reader.releaseLock()
  }

  if (isCancelled()) {
    return { status: 'cancelled' }
  }
  const result = finishStream(state)
  if (state.usage !== undefined) {
    const window = await windowPromise
    if (isCancelled()) {
      return { status: 'cancelled' }
    }
    context.emit({
      type: 'token_usage',
      turnId: input.turnId,
      turn: state.usage,
      step: state.usage,
      context: {
        tokens: state.usage.inputTokens,
        window,
        estimated: false,
      },
    })
  }
  return result
}

/** Отправляет chat-запрос; `stream_options` добавляется, пока провайдер его принимает. */
async function sendChatRequest(
  request: ProviderRequest,
  prompt: string,
  signal: AbortSignal,
  includeUsage: boolean,
): Promise<Response> {
  return fetch(`${request.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      accept: 'text/event-stream',
      'content-type': 'application/json',
      ...(request.apiKey === undefined
        ? {}
        : { authorization: `Bearer ${request.apiKey}` }),
    },
    body: JSON.stringify({
      model: request.model,
      stream: true,
      ...(includeUsage ? { stream_options: { include_usage: true } } : {}),
      messages: [{ role: 'user', content: prompt }],
    }),
    signal,
  })
}

/**
 * Проверяет отказ провайдера от необязательного параметра запроса.
 * Авторизация и лимиты с `stream_options` не связаны, поэтому такие ответы не повторяются.
 */
function isStreamOptionsRejected(status: number): boolean {
  if (status < 400 || status >= 500) {
    return false
  }
  return status !== 401 && status !== 403 && status !== 429
}

/** Проверяет конфигурацию провайдера и выбирает адрес и переменную ключа по preset id. */
function createRequest(input: AgentTurnInput): ProviderRequest {
  const model = stringConfig(input.config, 'model')
  if (model === undefined) {
    throw failureError('validation', 'Для провайдера не указана модель')
  }
  const configuredBaseUrl = stringConfig(input.config, 'baseUrl')
  const baseUrl = configuredBaseUrl ?? DEFAULT_BASE_URLS[input.providerId]
  if (baseUrl === undefined) {
    throw failureError('validation', 'Для провайдера не указан baseUrl')
  }
  let parsedUrl: URL
  try {
    parsedUrl = new URL(baseUrl)
  } catch {
    throw failureError('validation', 'baseUrl провайдера не является URL')
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw failureError('validation', 'baseUrl провайдера должен быть HTTP(S)')
  }
  const environmentName = API_KEY_ENVIRONMENT[input.providerId]
  const apiKey =
    environmentName === undefined
      ? undefined
      : process.env[environmentName]?.trim() || undefined

  return {
    baseUrl: baseUrl.replace(/\/+$/, ''),
    model,
    ...(apiKey === undefined ? {} : { apiKey }),
  }
}

/** Разбирает один data-кадр OpenAI: текстовые дельты, вызовы инструментов и finish_reason. */
function consumeSseData(data: string, state: StreamState): void {
  if (data.length === 0) {
    return
  }
  if (data === '[DONE]') {
    state.done = true
    return
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(data)
  } catch {
    throw failureError(
      'protocol_error',
      'Поток провайдера содержит некорректный JSON',
    )
  }
  if (!isRecord(parsed)) {
    throw failureError(
      'protocol_error',
      'Поток провайдера содержит некорректный chunk',
    )
  }
  if (parsed.error !== undefined) {
    throw failureError(
      'adapter_error',
      'Провайдер вернул ошибку в потоке',
      rpcErrorMessage(parsed.error),
    )
  }
  const usage = parseTokenUsage(parsed.usage)
  if (usage !== undefined) {
    state.usage = usage
  }
  if (!Array.isArray(parsed.choices)) {
    if (usage !== undefined) {
      return
    }
    throw failureError(
      'protocol_error',
      'Поток провайдера содержит некорректный chunk',
    )
  }
  const choice: unknown = parsed.choices[0]
  if (!isRecord(choice)) {
    return
  }
  const delta = isRecord(choice.delta) ? choice.delta : {}
  if (typeof delta.content === 'string' && delta.content.length > 0) {
    state.finalText += delta.content
    state.context.emit({
      type: 'assistant_delta',
      text: delta.content,
      turnId: state.turnId,
      itemId: 'assistant-message',
      itemType: 'agentMessage',
    })
  }
  if (Array.isArray(delta.tool_calls)) {
    for (const toolCall of delta.tool_calls) {
      appendToolCall(state, toolCall)
    }
  }
  if (
    typeof choice.finish_reason === 'string' &&
    choice.finish_reason.length > 0
  ) {
    state.finishReason = choice.finish_reason
  }
}

/** Преобразует блок `usage` провайдера в нормализованный расход шага модели. */
function parseTokenUsage(raw: unknown): AgentTokenUsage | undefined {
  if (!isRecord(raw)) {
    return undefined
  }
  const inputTokens = tokenCount(raw.prompt_tokens)
  const outputTokens = tokenCount(raw.completion_tokens)
  const totalTokens = tokenCount(raw.total_tokens)
  if (
    inputTokens === undefined &&
    outputTokens === undefined &&
    totalTokens === undefined
  ) {
    return undefined
  }
  const promptDetails = isRecord(raw.prompt_tokens_details)
    ? raw.prompt_tokens_details
    : {}

  const completionDetails = isRecord(raw.completion_tokens_details)
    ? raw.completion_tokens_details
    : {}

  const cacheWriteTokens =
    tokenCount(raw.cache_write_input_tokens) ??
    tokenCount(promptDetails.cache_write_tokens)

  const reasoningTokens = tokenCount(completionDetails.reasoning_tokens)
  const input = inputTokens ?? 0
  const output = outputTokens ?? 0

  return {
    inputTokens: input,
    cachedInputTokens: tokenCount(promptDetails.cached_tokens) ?? 0,
    ...(cacheWriteTokens === undefined
      ? {}
      : { cacheWriteInputTokens: cacheWriteTokens }),
    outputTokens: output,
    ...(reasoningTokens === undefined
      ? {}
      : { reasoningOutputTokens: reasoningTokens }),
    totalTokens: totalTokens ?? input + output,
  }
}

/** Читает неотрицательное числовое поле usage, игнорируя остальные значения. */
function tokenCount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : undefined
}

/** Накапливает фрагменты вызова инструмента по его индексу в потоке. */
function appendToolCall(state: StreamState, raw: unknown): void {
  if (!isRecord(raw)) {
    return
  }
  const index =
    typeof raw.index === 'number' && Number.isFinite(raw.index) ? raw.index : 0

  const existing: ToolCallState = state.toolCalls.get(index) ?? {
    name: '',
    arguments: '',
  }

  const id =
    typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : existing.id

  const call = isRecord(raw.function) ? raw.function : {}
  const name =
    existing.name.length > 0
      ? existing.name
      : typeof call.name === 'string'
        ? call.name
        : ''

  const argumentsFragment =
    typeof call.arguments === 'string'
      ? call.arguments
      : call.arguments === undefined || call.arguments === null
        ? ''
        : JSON.stringify(call.arguments)

  state.toolCalls.set(index, {
    ...(id === undefined ? {} : { id }),
    name,
    arguments: `${existing.arguments}${argumentsFragment}`,
  })
}

/** Превращает накопленный поток в итог хода и публикует сообщение или вызовы инструментов. */
function finishStream(state: StreamState): AgentTurnResult {
  if (state.finalText.length > 0) {
    state.context.emit({
      type: 'assistant_message',
      text: state.finalText,
      turnId: state.turnId,
      itemId: 'assistant-message',
      itemType: 'agentMessage',
    })
  }

  const toolCalls = [...state.toolCalls.entries()]
    .sort(([left], [right]) => left - right)
    .map(([index, call]) => emitToolCall(state, index, call))

  if (!state.done && state.finishReason === undefined) {
    return failed(
      'protocol_error',
      'Поток провайдера завершился без finish_reason',
    )
  }
  if (
    toolCalls.length > 0 ||
    state.finishReason === 'tool_calls' ||
    state.finishReason === 'function_call'
  ) {
    return failed(
      'unsupported_action',
      'Провайдер запросил вызов инструментов, а адаптер не исполняет инструменты',
    )
  }
  if (state.finishReason === 'length') {
    return failed('limit_exceeded', 'Провайдер прервал ответ по лимиту токенов')
  }
  if (state.finishReason === 'content_filter') {
    return failed('adapter_error', 'Провайдер отклонил ответ фильтром контента')
  }
  return { status: 'succeeded', result: state.finalText }
}

/** Публикует один вызов инструмента в общем контракте адаптеров. */
function emitToolCall(
  state: StreamState,
  index: number,
  call: ToolCallState,
): string {
  const toolCallId = call.id ?? `tool-call-${index}`
  state.context.emit({
    type: 'tool_call',
    toolCallId,
    name: call.name.length > 0 ? call.name : 'function',
    input: parseToolArguments(call.arguments),
    turnId: state.turnId,
    itemType: 'function',
  })
  return toolCallId
}

/** Разбирает аргументы вызова инструмента, сохраняя сырой текст при некорректном JSON. */
function parseToolArguments(argumentsText: string): AgentJsonValue {
  if (argumentsText.trim().length === 0) {
    return {}
  }
  try {
    return JSON.parse(argumentsText) as AgentJsonValue
  } catch {
    return argumentsText
  }
}

/** Собирает SSE-строки из произвольных сетевых chunk и ограничивает их размер. */
class SseDataDecoder {
  private buffer = Buffer.alloc(0)

  /** Создаёт декодер с предельным размером одной SSE-строки. */
  constructor(private readonly maxLineBytes: number) {}

  /** Возвращает все полные data-поля из очередного chunk. */
  push(chunk: Uint8Array): readonly string[] {
    this.buffer = Buffer.concat([this.buffer, Buffer.from(chunk)])
    return this.extractLines(false)
  }

  /** Извлекает последний data-кадр без завершающего перевода строки. */
  finish(): string | undefined {
    const values = this.extractLines(true)
    return values.at(-1)
  }

  /** Разбирает буфер по строкам и отбрасывает служебные поля SSE. */
  private extractLines(atEnd: boolean): readonly string[] {
    const values: string[] = []
    let newline = this.buffer.indexOf(0x0a)
    while (newline >= 0) {
      if (newline > this.maxLineBytes) {
        throw failureError(
          'limit_exceeded',
          'Строка потока провайдера превысила допустимый размер',
        )
      }
      const line = this.buffer
        .subarray(0, newline)
        .toString('utf8')
        .replace(/\r$/, '')

      const value = readDataField(line)
      if (value !== undefined) {
        values.push(value)
      }
      this.buffer = this.buffer.subarray(newline + 1)
      newline = this.buffer.indexOf(0x0a)
    }
    if (atEnd && this.buffer.length > 0) {
      if (this.buffer.length > this.maxLineBytes) {
        throw failureError(
          'limit_exceeded',
          'Последняя строка потока провайдера превысила допустимый размер',
        )
      }
      const value = readDataField(
        this.buffer.toString('utf8').replace(/\r$/, ''),
      )

      if (value !== undefined) {
        values.push(value)
      }
      this.buffer = Buffer.alloc(0)
    }
    if (this.buffer.length > this.maxLineBytes) {
      throw failureError(
        'limit_exceeded',
        'Незавершённая строка потока провайдера превысила допустимый размер',
      )
    }
    return values
  }
}

/** Возвращает содержимое поля data либо undefined для комментария или другого поля. */
function readDataField(line: string): string | undefined {
  if (!line.startsWith('data:')) {
    return undefined
  }
  return line.slice(5).trimStart()
}

/** Классифицирует HTTP-ошибку провайдера без сохранения заголовков авторизации. */
function providerHttpError(status: number, body: string): AgentError {
  if (status === 401 || status === 403) {
    return {
      code: 'adapter_error',
      message: 'Провайдер отклонил авторизацию',
      diagnostic: `HTTP ${status}: ${redactSecrets(body)}`,
    }
  }
  if (status === 429) {
    return {
      code: 'limit_exceeded',
      message: 'Провайдер ограничил частоту запросов',
      diagnostic: `HTTP 429: ${redactSecrets(body)}`,
    }
  }
  return {
    code: 'adapter_error',
    message: `Провайдер вернул HTTP ${status}`,
    diagnostic: redactSecrets(body),
  }
}

/** Преобразует сетевую или протокольную ошибку в нормализованный результат. */
function normalizeAdapterFailure(error: unknown): AgentError {
  if (isAgentFailureError(error)) {
    const { code, message, diagnostic } = error.agentError
    return {
      code,
      message: redactSecrets(message),
      ...(diagnostic === undefined
        ? {}
        : { diagnostic: redactSecrets(diagnostic) }),
    }
  }
  const message = error instanceof Error ? error.message : String(error)
  if (isNetworkError(error)) {
    return {
      code: 'provider_unavailable',
      message: 'Провайдер недоступен',
      diagnostic: redactSecrets(message).slice(0, 4_000),
    }
  }
  return {
    code: 'adapter_error',
    message: 'Не удалось выполнить запрос к провайдеру',
    diagnostic: redactSecrets(message).slice(0, 4_000),
  }
}

/** Создаёт ошибку с нормализованным кодом, понятным normalizeAdapterFailure. */
function failureError(
  code: AgentError['code'],
  message: string,
  diagnostic?: string,
): Error & { readonly agentError: AgentError } {
  return Object.assign(new Error(message), {
    agentError: {
      code,
      message,
      ...(diagnostic === undefined
        ? {}
        : { diagnostic: redactSecrets(diagnostic).slice(0, 4_000) }),
    },
  })
}

/** Создаёт быстрый нормализованный результат failed для протокольных ошибок. */
function failed(code: AgentError['code'], message: string): AgentTurnResult {
  return { status: 'failed', error: { code, message } }
}

/** Читает необязательную строковую настройку провайдера. */
function stringConfig(
  config: Readonly<Record<string, AgentJsonValue>>,
  name: string,
): string | undefined {
  const value = config[name]
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined
}

/** Извлекает читаемое сообщение из ошибки OpenAI-совместимого провайдера. */
function rpcErrorMessage(value: unknown): string {
  if (isRecord(value) && typeof value.message === 'string') {
    return value.message
  }
  return JSON.stringify(value)
}

/** Удаляет типовые токены из тела ошибки перед диагностикой. */
function redactSecrets(value: string): string {
  return value.replace(/\b(sk-|Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
}

/** Проверяет, была ли ошибка отменена через AbortController. */
function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

/** Проверяет ошибку с кодом, созданную этим адаптером. */
function isAgentFailureError(
  error: unknown,
): error is Error & { readonly agentError: AgentError } {
  return error instanceof Error && 'agentError' in error
}

/** Определяет сбой соединения с провайдером, включая причину в цепочке ошибок. */
function isNetworkError(error: unknown): boolean {
  const cause =
    error instanceof Error ? (error as { cause?: unknown }).cause : undefined

  return [error, cause].some((candidate) => {
    if (candidate === undefined || candidate === null) {
      return false
    }
    if (
      candidate instanceof Error &&
      candidate.name === 'TypeError' &&
      /fetch|terminated/i.test(candidate.message)
    ) {
      return true
    }
    const code =
      typeof candidate === 'object' && 'code' in candidate
        ? (candidate as { readonly code?: unknown }).code
        : undefined

    return typeof code === 'string' && NETWORK_ERROR_CODES.has(code)
  })
}

/** Проверяет произвольный JSON-chunk перед чтением полей. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
