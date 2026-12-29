import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

import type {
  AgentAdapterEvent,
  AgentError,
  AgentJsonValue,
  AgentTokenUsage,
  AgentTurnResult,
} from '../agents/contracts'
import {
  codexAgentOriginator,
  isAgentDialogThread,
  mapCoreCodexThreadList,
  mapCoreCodexThreadMessages,
  mapCoreCodexThreadRead,
  mapCoreCodexTurnsList,
  selectCoreCodexThreadMessages,
  type CoreCodexThreadDetails,
  type CoreCodexThreadMessage,
  type CoreCodexThreadSummary,
  type CoreCodexTurnsPage,
} from './codexThreads'

/** Скалярное значение настройки Codex, передаваемой процессу параметром `-c`. */
export type CoreCodexConfigValue = string | number | boolean

/** Политика подтверждений, которую принимает app-server в параметре запроса. */
export type CoreCodexApprovalPolicy = 'untrusted' | 'on-request' | 'never'

/** Режим песочницы Codex, передаваемый в запросе открытия треда. */
export type CoreCodexSandboxMode =
  'read-only' | 'workspace-write' | 'danger-full-access'

/** Параметры одного хода основного Codex. */
export interface CoreCodexTurnRequest {
  readonly turnId: string
  readonly prompt: string
  readonly sessionId?: string
  /** id агента Local AI: попадает в `clientInfo.name` (`local-ai-core:<agentId>`) и `originator` треда. */
  readonly agentId?: string
  /** имя агента Local AI: передаётся дочернему процессу в `LOCAL_AI_AGENT_NAME`. */
  readonly agentName?: string
  readonly model?: string
  readonly modelProvider?: string
  readonly reasoningEffort?: string
  readonly reasoningSummary?: string
  readonly baseInstructions?: string
  readonly developerInstructions?: string
  readonly approvalPolicy?: CoreCodexApprovalPolicy
  readonly approvalsReviewer?: string
  readonly sandbox?: CoreCodexSandboxMode
  readonly serviceTier?: string
  /** Переопределения `config.toml` для конкретного треда в параметре `config`. */
  readonly threadConfig?: Readonly<Record<string, unknown>>
  /** Переопределения `config.toml`, которые передаются процессу Codex как `-c key=value`. */
  readonly config?: Readonly<Record<string, CoreCodexConfigValue>>
  /** Откуда брать рабочее окно модели; по умолчанию — встроенный OpenAI. */
  readonly contextWindow?: CoreCodexContextWindowSource
  /** Включает запись trace-бандлов Codex с полным телом запроса к модели. */
  readonly debugRequests?: boolean
}

/** Источник рабочего (usable) окна модели для хода Codex. */
export type CoreCodexContextWindowSource =
  | { readonly kind: 'builtin' }
  | {
      readonly kind: 'external'
      readonly modelProvider: string
      readonly baseUrl: string
      readonly envKey?: string
      readonly model?: string
    }
  | { readonly kind: 'unknown' }

/** Запрос рабочего окна внешней модели по каталогу провайдера. */
export interface CoreCodexModelWindowRequest {
  readonly modelProvider: string
  readonly baseUrl: string
  readonly envKey?: string
  readonly model?: string
}

/** Возвращает рабочее окно внешней модели либо null, если оно неизвестно. */
export type CoreCodexModelWindowResolver = (
  request: CoreCodexModelWindowRequest,
) => Promise<number | null>

/** Ограничения чтения списка тредов Codex для диалогов агента. */
export interface CoreCodexListThreadsOptions {
  /** id агента Local AI: попадает в `clientInfo.name` и `LOCAL_AI_AGENT_ID`. */
  readonly agentId?: string
  /** Размер страницы `thread/list`, по умолчанию 100. */
  readonly pageSize?: number
  /** Максимум страниц, чтобы не читать бесконечно длинную историю. */
  readonly maxPages?: number
  /** Таймаут одного JSON-RPC-запроса к Codex, мс. */
  readonly timeoutMs?: number
}

/** Ограничения чтения треда Codex для истории диалога агента. */
export interface CoreCodexReadThreadOptions {
  /** id агента Local AI: попадает в `clientInfo.name`, `LOCAL_AI_AGENT_ID` и проверку принадлежности треда. */
  readonly agentId: string
  /** id треда Codex из списка диалогов. */
  readonly threadId: string
  /** Сколько последних сообщений вернуть; без значения возвращаются все. */
  readonly limit?: number
  /** Таймаут JSON-RPC-запроса к Codex, мс. */
  readonly timeoutMs?: number
}

/** Ошибка чтения чужого или несуществующего треда Codex. */
export class CoreCodexThreadNotFoundError extends Error {
  /** Запоминает id треда, который не найден у агента. */
  constructor(readonly threadId: string) {
    super(`Тред Codex ${threadId} не найден`)
    this.name = 'CoreCodexThreadNotFoundError'
  }
}

/** Ограничения и пути, которые менеджер использует для дочерних процессов. */
export interface CoreCodexManagerOptions {
  readonly binary?: string
  readonly homeDirectory: string
  readonly workingDirectory: string
  /** Необязательный предел размера одного кадра JSONL; без значения лимита нет. */
  readonly maxLineBytes?: number
  readonly maxStderrBytes?: number
  readonly killTimeoutMs?: number
  readonly environment?: NodeJS.ProcessEnv
  /** Возвращает рабочее окно внешней модели по каталогу её провайдера. */
  readonly resolveModelContextWindow?: CoreCodexModelWindowResolver
}

/** Запущенный ход, которым runtime может управлять только через явные методы. */
export interface CoreCodexTurnRun {
  readonly completion: Promise<AgentTurnResult>
  readonly cancel: () => Promise<void>
}

interface PendingRequest {
  readonly resolve: (value: unknown) => void
  readonly reject: (error: Error) => void
}

/** Токены в разрезе компонент одного снимка `thread/tokenUsage/updated`. */
interface TokenUsageBreakdown {
  readonly inputTokens: number
  readonly cachedInputTokens: number
  readonly cacheWriteInputTokens: number
  readonly outputTokens: number
  readonly reasoningOutputTokens: number
  readonly totalTokens: number
}

/** Накопленное состояние расхода одного хода для дельт `total`. */
interface TurnTokenUsageState {
  hasBaseline: boolean
  baseline: TokenUsageBreakdown
  turn: TokenUsageBreakdown
  seen: boolean
  lastTotal: TokenUsageBreakdown
  lastStep: TokenUsageBreakdown
  lastWindow: number | null
}

interface ActiveCodexRun {
  readonly child: ChildProcessWithoutNullStreams
  readonly finish: (result: AgentTurnResult) => void
  readonly exited: Promise<void>
  readonly decoder: JsonLineDecoder
  readonly pendingRequests: Map<number, PendingRequest>
  readonly itemDeltas: Map<string, string>
  terminal: AgentTurnResult | undefined
  turnStarted: boolean
  cancelled: boolean
  closed: boolean
  finalText: string | undefined
  stderr: Buffer
  killTimer?: NodeJS.Timeout
  nextRequestId: number
  threadId?: string
  turnId?: string
  contextWindowSource: CoreCodexContextWindowSource
  contextWindow: number | null
  externalWindow?: Promise<number | null>
  readonly tokenUsage: Map<string, TurnTokenUsageState>
}

/** Запускает Codex CLI для хода и превращает JSON-RPC в события runtime. */
export class CoreCodexManager {
  private readonly binary: string
  /** `CODEX_HOME` конфигурации агента: здесь же лежат trace-бандлы `rollout-traces`. */
  readonly homeDirectory: string
  private readonly workingDirectory: string
  private readonly maxLineBytes: number | undefined
  private readonly maxStderrBytes: number
  private readonly killTimeoutMs: number
  private readonly environment: NodeJS.ProcessEnv
  private readonly resolveModelContextWindow?: CoreCodexModelWindowResolver
  private readonly activeRuns = new Set<ActiveCodexRun>()
  private closing = false

  /** Сохраняет конфигурацию профиля, не запуская процесс до первого хода. */
  constructor(options: CoreCodexManagerOptions) {
    this.binary = options.binary ?? 'codex'
    this.homeDirectory = options.homeDirectory
    this.workingDirectory = options.workingDirectory
    this.maxLineBytes = options.maxLineBytes
    this.maxStderrBytes = options.maxStderrBytes ?? 32_768
    this.killTimeoutMs = options.killTimeoutMs ?? 2_000
    this.environment = options.environment ?? process.env
    this.resolveModelContextWindow = options.resolveModelContextWindow
  }

  /** Готовит CODEX_HOME профиля конфигурации агента. */
  async start(): Promise<void> {
    await mkdir(this.homeDirectory, { recursive: true, mode: 0o700 })
  }

  /** Запускает короткоживущий app-server на ход и возвращает поток управления им. */
  startTurn(
    request: CoreCodexTurnRequest,
    emit: (event: AgentAdapterEvent) => void,
  ): CoreCodexTurnRun {
    if (this.closing) {
      return completedRun(
        failedResult('process_failure', 'Core-Codex уже остановлен'),
      )
    }

    let child: ChildProcessWithoutNullStreams
    try {
      child = spawn(this.binary, buildAppServerArgs(request), {
        cwd: this.workingDirectory,
        env: this.buildEnvironment(request),
        stdio: ['pipe', 'pipe', 'pipe'],
        detached: process.platform !== 'win32',
      })
    } catch (error) {
      return completedRun(
        failedResult(
          'process_failure',
          'Не удалось запустить Codex',
          error instanceof Error ? error.message : String(error),
        ),
      )
    }

    const contextWindowSource: CoreCodexContextWindowSource =
      request.contextWindow ?? { kind: 'builtin' }

    const externalWindow = this.startExternalWindowLookup(contextWindowSource)

    let resolveCompletion: (result: AgentTurnResult) => void = () => undefined
    let resolveExited: () => void = () => undefined
    const completion = new Promise<AgentTurnResult>((resolve) => {
      resolveCompletion = resolve
    })

    const exited = new Promise<void>((resolve) => {
      resolveExited = resolve
    })

    const run: ActiveCodexRun = {
      child,
      finish: resolveCompletion,
      exited,
      decoder: new JsonLineDecoder(this.maxLineBytes),
      pendingRequests: new Map(),
      itemDeltas: new Map(),
      terminal: undefined,
      turnStarted: false,
      cancelled: false,
      closed: false,
      finalText: undefined,
      stderr: Buffer.alloc(0),
      nextRequestId: 1,
      contextWindowSource,
      contextWindow: null,
      ...(externalWindow === undefined ? {} : { externalWindow }),
      tokenUsage: new Map(),
    }

    this.activeRuns.add(run)

    child.stdout.on('data', (chunk: Buffer) => {
      try {
        for (const line of run.decoder.push(chunk)) {
          this.handleLine(run, line, emit)
        }
      } catch (error) {
        this.failProtocol(run, error)
      }
    })
    child.stderr.on('data', (chunk: Buffer) => {
      run.stderr = Buffer.concat([run.stderr, chunk])
      if (run.stderr.length > this.maxStderrBytes) {
        run.stderr = run.stderr.subarray(
          run.stderr.length - this.maxStderrBytes,
        )
      }
    })
    child.stdin.on('error', () => undefined)
    child.on('error', (error) => {
      run.terminal ??= failedResult(
        'process_failure',
        'Не удалось запустить Codex',
        error.message,
      )
    })
    child.on('close', (code, signal) => {
      try {
        const trailing = run.decoder.finish()
        if (trailing !== undefined) {
          this.handleLine(run, trailing, emit)
        }
      } catch (error) {
        run.terminal = failedResult(
          'protocol_error',
          'Codex вернул некорректный последний JSON-RPC-кадр',
          error instanceof Error ? error.message : String(error),
        )
      }
      this.rejectPendingRequests(run, 'Соединение с Codex закрыто')
      this.handleClose(run, code, signal)
      resolveExited()
    })

    void this.runTurn(run, request, emit).catch((error: unknown) => {
      run.terminal ??= failedResult(
        'adapter_error',
        'Codex не выполнил ход',
        error instanceof Error ? error.message : String(error),
      )
      this.terminate(run)
    })

    return {
      completion,
      cancel: async () => {
        if (run.closed) {
          return
        }
        run.cancelled = true
        this.interruptTurn(run)
        this.terminate(run)
        await run.exited
      },
    }
  }

  /** Завершает все активные ходы и их деревья процессов при остановке ядра. */
  async close(): Promise<void> {
    this.closing = true
    const runs = [...this.activeRuns]
    await Promise.allSettled(
      runs.map((run) => {
        run.cancelled = true
        this.interruptTurn(run)
        this.terminate(run)
        return run.exited
      }),
    )
  }

  /**
   * Читает треды конфигурации агента отдельным короткоживущим app-server
   * (`initialize` → `thread/list` с пагинацией) и возвращает их сводки.
   */
  async listThreads(
    options: CoreCodexListThreadsOptions = {},
  ): Promise<readonly CoreCodexThreadSummary[]> {
    if (this.closing) {
      throw new Error('Core-Codex уже остановлен')
    }
    const pageSize = options.pageSize ?? 100
    const maxPages = options.maxPages ?? 50
    const session = this.openReadSession(options.agentId, options.timeoutMs)

    try {
      const threads: CoreCodexThreadSummary[] = []
      await session.request('initialize', initializeParams(options.agentId))
      let cursor: string | null = null
      for (let page = 0; page < maxPages; page += 1) {
        const result = await session.request('thread/list', {
          limit: pageSize,
          useStateDbOnly: true,
          archived: false,
          sortKey: 'updated_at',
          sortDirection: 'desc',
          ...(cursor === null ? {} : { cursor }),
        })

        const mapped = mapCoreCodexThreadList(result)
        threads.push(...mapped.threads)
        cursor = mapped.nextCursor
        if (cursor === null) {
          break
        }
      }
      return threads
    } finally {
      await session.close()
    }
  }

  /**
   * Читает один тред Codex отдельным короткоживущим app-server:
   * `initialize` → `thread/read` без ходов → `thread/turns/list` страницами.
   * Чужой, субагентский или несуществующий тред завершается
   * `CoreCodexThreadNotFoundError`.
   */
  async readThread(
    options: CoreCodexReadThreadOptions,
  ): Promise<CoreCodexThreadDetails> {
    if (this.closing) {
      throw new Error('Core-Codex уже остановлен')
    }
    const session = this.openReadSession(options.agentId, options.timeoutMs)

    try {
      await session.request('initialize', initializeParams(options.agentId))
      let result: unknown
      try {
        result = await session.request('thread/read', {
          threadId: options.threadId,
          includeTurns: false,
        })
      } catch (error) {
        if (isUnknownThreadError(error)) {
          throw new CoreCodexThreadNotFoundError(options.threadId)
        }
        throw error
      }
      const { thread } = mapCoreCodexThreadRead(result)
      if (!isAgentDialogThread(thread, options.agentId)) {
        throw new CoreCodexThreadNotFoundError(options.threadId)
      }
      const history = await readThreadMessages(session, thread, options.limit)

      return {
        thread,
        messages: history.messages,
        ...(history.warning === undefined ? {} : { warning: history.warning }),
      }
    } finally {
      await session.close()
    }
  }

  /** Запускает короткоживущий app-server на один проход чтения данных без хода. */
  private openReadSession(
    agentId: string | undefined,
    timeoutMs = 20_000,
  ): CodexReadSession {
    let child: ChildProcessWithoutNullStreams
    try {
      child = spawn(
        this.binary,
        [...APP_SERVER_ARGS, ...FORCED_CODEX_CONFIG_ARGS],
        {
          cwd: this.workingDirectory,
          env: this.buildProcessEnvironment(agentId),
          stdio: ['pipe', 'pipe', 'pipe'],
          detached: process.platform !== 'win32',
        },
      )
    } catch (error) {
      throw new Error(
        `Не удалось запустить Codex: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
    return new CodexReadSession(
      child,
      this.maxLineBytes,
      this.killTimeoutMs,
      timeoutMs,
    )
  }

  /** Выполняет initialize, открывает или продолжает тред и запускает один ход. */
  private async runTurn(
    run: ActiveCodexRun,
    request: CoreCodexTurnRequest,
    emit: (event: AgentAdapterEvent) => void,
  ): Promise<void> {
    await this.request(run, 'initialize', initializeParams(request.agentId))
    this.notify(run, 'initialized')

    const threadId = await this.resolveThread(run, request)
    run.threadId = threadId
    emit({ type: 'session_changed', sessionId: threadId })

    if (run.externalWindow !== undefined) {
      run.contextWindow = await run.externalWindow
    }

    const response = await this.request(run, 'turn/start', {
      threadId,
      input: [{ type: 'text', text: request.prompt, text_elements: [] }],
      cwd: this.workingDirectory,
      ...(request.model === undefined ? {} : { model: request.model }),
      ...(request.reasoningEffort === undefined
        ? {}
        : { effort: request.reasoningEffort }),
      ...(request.reasoningSummary === undefined
        ? {}
        : { summary: request.reasoningSummary }),
      ...(request.approvalPolicy === undefined
        ? {}
        : { approvalPolicy: request.approvalPolicy }),
      ...(request.approvalsReviewer === undefined
        ? {}
        : { approvalsReviewer: request.approvalsReviewer }),
      ...(request.serviceTier === undefined
        ? {}
        : { serviceTier: request.serviceTier }),
    })

    const turnId = nestedStringId(response, 'turn')
    if (turnId === undefined) {
      throw new Error('Ответ Codex на turn/start не содержит turn.id')
    }
    run.turnId = turnId
    if (!run.turnStarted) {
      run.turnStarted = true
      emit({ type: 'turn_started', turnId, status: 'inProgress' })
    }
  }

  /** Продолжает существующий тред, а при потере rollout создаёт новый. */
  private async resolveThread(
    run: ActiveCodexRun,
    request: CoreCodexTurnRequest,
  ): Promise<string> {
    const overrides = {
      cwd: this.workingDirectory,
      ...(request.model === undefined ? {} : { model: request.model }),
      ...(request.modelProvider === undefined
        ? {}
        : { modelProvider: request.modelProvider }),
      ...(request.baseInstructions === undefined
        ? {}
        : { baseInstructions: request.baseInstructions }),
      ...(request.developerInstructions === undefined
        ? {}
        : { developerInstructions: request.developerInstructions }),
      ...(request.approvalPolicy === undefined
        ? {}
        : { approvalPolicy: request.approvalPolicy }),
      ...(request.approvalsReviewer === undefined
        ? {}
        : { approvalsReviewer: request.approvalsReviewer }),
      ...(request.sandbox === undefined ? {} : { sandbox: request.sandbox }),
      ...(request.serviceTier === undefined
        ? {}
        : { serviceTier: request.serviceTier }),
      ...(request.threadConfig === undefined
        ? {}
        : { config: request.threadConfig }),
    }

    if (request.sessionId !== undefined) {
      try {
        const response = await this.request(run, 'thread/resume', {
          threadId: request.sessionId,
          excludeTurns: true,
          ...overrides,
        })

        return nestedStringId(response, 'thread') ?? request.sessionId
      } catch (error) {
        if (!isMissingThreadError(error)) {
          throw error
        }
      }
    }

    const response = await this.request(run, 'thread/start', {
      ...overrides,
      ephemeral: false,
    })

    const threadId = nestedStringId(response, 'thread')
    if (threadId === undefined) {
      throw new Error('Ответ Codex на thread/start не содержит thread.id')
    }
    return threadId
  }

  /** Отправляет JSON-RPC-запрос и ждёт парный ответ без ограничения длительности модели. */
  private request(
    run: ActiveCodexRun,
    method: string,
    params: Readonly<Record<string, unknown>>,
  ): Promise<unknown> {
    if (run.closed) {
      return Promise.reject(new Error('Соединение с Codex закрыто'))
    }
    const id = run.nextRequestId++
    return new Promise<unknown>((resolve, reject) => {
      run.pendingRequests.set(id, { resolve, reject })
      try {
        this.send(run, { id, method, params })
      } catch (error) {
        run.pendingRequests.delete(id)
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    })
  }

  /** Отправляет JSON-RPC-уведомление, не ожидая ответа. */
  private notify(run: ActiveCodexRun, method: string): void {
    this.send(run, { method })
  }

  /** Передаёт один JSON-RPC-кадр в stdin дочернего Codex. */
  private send(
    run: ActiveCodexRun,
    message: Readonly<Record<string, unknown>>,
  ): void {
    if (run.closed || run.child.stdin.destroyed) {
      throw new Error('Соединение с Codex закрыто')
    }
    run.child.stdin.write(`${JSON.stringify(message)}\n`)
  }

  /** Разбирает ответ, уведомление или серверный запрос Codex. */
  private handleLine(
    run: ActiveCodexRun,
    line: string,
    emit: (event: AgentAdapterEvent) => void,
  ): void {
    if (line.trim().length === 0) {
      return
    }
    const parsed: unknown = JSON.parse(line)
    if (!isRecord(parsed)) {
      throw new Error('JSON-RPC-кадр Codex не является объектом')
    }

    if (parsed.id !== undefined && parsed.method !== undefined) {
      this.rejectServerRequest(run, parsed.id, parsed.method)
      return
    }
    if (parsed.id !== undefined) {
      this.handleResponse(run, parsed)
      return
    }
    if (typeof parsed.method === 'string') {
      this.handleNotification(run, parsed.method, parsed.params, emit)
    }
  }

  /** Завершает ожидающий запрос результатом или нормализованной ошибкой Codex. */
  private handleResponse(
    run: ActiveCodexRun,
    message: Record<string, unknown>,
  ): void {
    const id = typeof message.id === 'number' ? message.id : undefined
    if (id === undefined) {
      return
    }
    const pending = run.pendingRequests.get(id)
    if (pending === undefined) {
      return
    }
    run.pendingRequests.delete(id)
    if (message.error !== undefined) {
      pending.reject(new Error(rpcErrorMessage(message.error)))
    } else {
      pending.resolve(message.result)
    }
  }

  /** Обрабатывает потоковые сообщения, инструменты и завершение хода Codex. */
  private handleNotification(
    run: ActiveCodexRun,
    method: string,
    rawParams: unknown,
    emit: (event: AgentAdapterEvent) => void,
  ): void {
    const params = isRecord(rawParams) ? rawParams : {}
    if (!this.belongsToRun(run, params)) {
      return
    }

    if (method === 'item/agentMessage/delta') {
      this.handleAgentDelta(run, params, emit)
      return
    }
    if (method === 'item/started' && isRecord(params.item)) {
      this.handleItem(
        run,
        params.item,
        'started',
        emit,
        stringField(params, 'turnId'),
      )
      return
    }
    if (method === 'item/completed' && isRecord(params.item)) {
      this.handleItem(
        run,
        params.item,
        'completed',
        emit,
        stringField(params, 'turnId'),
      )
      return
    }
    if (method === 'turn/started') {
      const turnId = nestedStringId(params, 'turn')
      if (turnId !== undefined && run.turnId === undefined) {
        run.turnId = turnId
      }
      if (turnId !== undefined && !run.turnStarted) {
        run.turnStarted = true
        const turn = isRecord(params.turn) ? params.turn : {}
        const status = stringField(turn, 'status')
        emit({
          type: 'turn_started',
          turnId,
          ...(status === undefined ? {} : { status }),
        })
      }
      return
    }
    if (method === 'turn/completed') {
      this.handleTurnCompleted(run, params, emit)
      return
    }
    if (method === 'thread/tokenUsage/updated') {
      this.handleTokenUsage(run, params, emit)
      return
    }
    if (method === 'error') {
      this.handleTurnError(run, params, emit)
      return
    }
    if (method === 'warning' || method === 'configWarning') {
      const message = stringField(params, 'message')
      if (message !== undefined) {
        emit({ type: 'warning', message })
      }
    }
  }

  /** Публикует текстовую дельту сразу и накапливает её для страховки финального сообщения. */
  private handleAgentDelta(
    run: ActiveCodexRun,
    params: Record<string, unknown>,
    emit: (event: AgentAdapterEvent) => void,
  ): void {
    const delta = stringField(params, 'delta')
    const itemId = stringField(params, 'itemId') ?? 'codex-message'
    if (delta === undefined || delta.length === 0) {
      return
    }
    const turnId =
      stringField(params, 'turnId') ?? run.turnId ?? 'codex-message'

    run.itemDeltas.set(itemId, `${run.itemDeltas.get(itemId) ?? ''}${delta}`)
    emit({
      type: 'assistant_delta',
      text: delta,
      turnId,
      itemId,
      itemType: 'agentMessage',
    })
  }

  /** Переводит элементы app-server в сообщения и события инструментов общего контракта. */
  private handleItem(
    run: ActiveCodexRun,
    value: Record<string, unknown>,
    phase: 'started' | 'completed',
    emit: (event: AgentAdapterEvent) => void,
    eventTurnId?: string,
  ): void {
    if (typeof value.type !== 'string') {
      return
    }
    const itemId = stringField(value, 'id') ?? 'codex-item'
    const itemType = value.type
    const turnId = eventTurnId ?? run.turnId

    if (value.type === 'agentMessage') {
      if (phase === 'completed') {
        const text =
          stringField(value, 'text') ?? run.itemDeltas.get(itemId) ?? undefined

        if (text !== undefined) {
          run.finalText = text
          emit({
            type: 'assistant_message',
            text,
            ...(turnId === undefined ? {} : { turnId }),
            itemId,
            itemType,
          })
        }
      }
      return
    }

    if (value.type === 'commandExecution') {
      if (phase === 'started') {
        emit({
          type: 'tool_call',
          toolCallId: itemId,
          name: 'shell',
          input: { command: stringField(value, 'command') ?? '' },
          ...(turnId === undefined ? {} : { turnId }),
          itemType,
        })
        return
      }
      const exitCode = numericField(value, 'exitCode')
      emit({
        type: 'tool_result',
        toolCallId: itemId,
        output: {
          exitCode: exitCode ?? null,
          output: stringField(value, 'aggregatedOutput') ?? '',
        },
        isError:
          exitCode !== undefined
            ? exitCode !== 0
            : stringField(value, 'status') === 'failed',
        ...(turnId === undefined ? {} : { turnId }),
        itemType,
      })
      return
    }

    if (isToolItem(value.type)) {
      if (phase === 'started') {
        emit({
          type: 'tool_call',
          toolCallId: itemId,
          name: toolItemName(value),
          input: toAgentJson(value),
          ...(turnId === undefined ? {} : { turnId }),
          itemType,
        })
        return
      }
      emit({
        type: 'tool_result',
        toolCallId: itemId,
        output: toAgentJson(value),
        isError: isFailedToolItem(value),
        ...(turnId === undefined ? {} : { turnId }),
        itemType,
      })
    }
  }

  /** Завершает ход по итоговому статусу и закрывает процесс Codex. */
  private handleTurnCompleted(
    run: ActiveCodexRun,
    params: Record<string, unknown>,
    emit: (event: AgentAdapterEvent) => void,
  ): void {
    if (run.terminal !== undefined) {
      return
    }
    const turn = isRecord(params.turn) ? params.turn : {}
    const status = stringField(turn, 'status')
    const turnId =
      stringField(turn, 'id') ?? stringField(params, 'turnId') ?? run.turnId

    const completedStatus =
      status === 'completed'
        ? 'completed'
        : status === 'interrupted'
          ? run.cancelled
            ? 'cancelled'
            : 'interrupted'
          : 'failed'

    if (turnId !== undefined && !run.turnStarted) {
      run.turnId ??= turnId
      run.turnStarted = true
      emit({ type: 'turn_started', turnId, status: 'inProgress' })
    }

    if (turnId !== undefined) {
      emit({
        type: 'turn_completed',
        turnId,
        status: completedStatus,
      })
    }

    if (status === 'completed') {
      run.terminal = {
        status: 'succeeded',
        ...(run.finalText === undefined ? {} : { result: run.finalText }),
      }
    } else if (status === 'interrupted') {
      run.terminal = run.cancelled
        ? { status: 'cancelled' }
        : { status: 'interrupted' }
    } else {
      const error = isRecord(turn.error) ? turn.error : turn
      run.terminal = failedResult(
        'adapter_error',
        'Codex не выполнил ход',
        technicalMessage(error),
      )
    }
    this.terminate(run)
  }

  /** Повторяемую ошибку показывает предупреждением, окончательную завершает результатом failed. */
  private handleTurnError(
    run: ActiveCodexRun,
    params: Record<string, unknown>,
    emit: (event: AgentAdapterEvent) => void,
  ): void {
    const error = isRecord(params.error) ? params.error : params
    const message = technicalMessage(error) ?? 'Ошибка Codex'
    if (params.willRetry === true) {
      emit({ type: 'warning', message })
      return
    }
    run.terminal ??= failedResult('adapter_error', 'Ошибка Codex', message)
    this.terminate(run)
  }

  /** Запускает фоновый поиск окна внешней модели, не блокируя запуск процесса. */
  private startExternalWindowLookup(
    source: CoreCodexContextWindowSource,
  ): Promise<number | null> | undefined {
    if (source.kind !== 'external') {
      return undefined
    }
    if (this.resolveModelContextWindow === undefined) {
      return Promise.resolve(null)
    }
    return this.resolveModelContextWindow({
      modelProvider: source.modelProvider,
      baseUrl: source.baseUrl,
      ...(source.envKey === undefined ? {} : { envKey: source.envKey }),
      ...(source.model === undefined ? {} : { model: source.model }),
    }).catch(() => null)
  }

  /** Определяет рабочее окно модели по источнику хода и уведомлению Codex. */
  private resolveContextWindow(
    run: ActiveCodexRun,
    modelContextWindow: number | null,
  ): number | null {
    if (run.contextWindowSource.kind === 'builtin') {
      return modelContextWindow
    }
    if (run.contextWindowSource.kind === 'external') {
      return run.contextWindow
    }
    return null
  }

  /** Нормализует `thread/tokenUsage/updated` в расход хода, шаг и контекст. */
  private handleTokenUsage(
    run: ActiveCodexRun,
    params: Record<string, unknown>,
    emit: (event: AgentAdapterEvent) => void,
  ): void {
    if (run.terminal !== undefined) {
      return
    }
    const usage = isRecord(params.tokenUsage) ? params.tokenUsage : undefined
    if (
      usage === undefined ||
      !isRecord(usage.total) ||
      !isRecord(usage.last)
    ) {
      return
    }

    const turnId = stringField(params, 'turnId') ?? run.turnId
    if (turnId !== undefined && run.turnId === undefined) {
      run.turnId = turnId
    }

    const total = readTokenBreakdown(usage.total)
    const last = readTokenBreakdown(usage.last)
    const lastReal = last.inputTokens + last.outputTokens > 0
    const synthetic =
      last.totalTokens > 0 && last.inputTokens === 0 && last.outputTokens === 0

    if (!lastReal && !synthetic) {
      return
    }

    const window = this.resolveContextWindow(
      run,
      positiveNumber(usage.modelContextWindow),
    )

    const key = turnId ?? 'codex-turn'
    const state = run.tokenUsage.get(key) ?? createTurnTokenUsageState()

    const sameValues =
      state.seen &&
      sameBreakdown(state.lastTotal, total) &&
      sameBreakdown(state.lastStep, last)

    if (sameValues && state.lastWindow === window) {
      return
    }

    if (synthetic) {
      this.recordSyntheticTokenUsage(
        run,
        key,
        state,
        { total, last, window, turnId },
        emit,
      )
      return
    }

    if (!state.hasBaseline) {
      state.hasBaseline = true
      state.baseline = subtractBreakdown(total, last)
    }
    const delta = subtractBreakdown(total, state.baseline)
    if (isZeroBreakdown(delta)) {
      if (!sameValues) {
        return
      }
      state.lastWindow = window
      run.tokenUsage.set(key, state)
      emit({
        type: 'token_usage',
        ...(turnId === undefined ? {} : { turnId }),
        turn: toAgentTokenUsage(state.turn),
        step: toAgentTokenUsage(last),
        context: {
          tokens: last.inputTokens,
          window,
          estimated: false,
        },
      })
      return
    }

    state.turn = addBreakdown(state.turn, delta)
    state.baseline = total
    state.seen = true
    state.lastTotal = total
    state.lastStep = last
    state.lastWindow = window
    run.tokenUsage.set(key, state)
    emit({
      type: 'token_usage',
      ...(turnId === undefined ? {} : { turnId }),
      turn: toAgentTokenUsage(state.turn),
      step: toAgentTokenUsage(last),
      context: { tokens: last.inputTokens, window, estimated: false },
    })
  }

  /** Публикует синтетическую оценку контекста без прибавления к расходу хода. */
  private recordSyntheticTokenUsage(
    run: ActiveCodexRun,
    key: string,
    state: TurnTokenUsageState,
    snapshot: {
      readonly total: TokenUsageBreakdown
      readonly last: TokenUsageBreakdown
      readonly window: number | null
      readonly turnId: string | undefined
    },
    emit: (event: AgentAdapterEvent) => void,
  ): void {
    const { total, last, window, turnId } = snapshot
    const fillToContextWindow =
      total.inputTokens === 0 &&
      total.outputTokens === 0 &&
      total.totalTokens > 0

    const contextTokens = fillToContextWindow
      ? total.totalTokens
      : last.totalTokens

    if (!state.hasBaseline || fillToContextWindow) {
      state.hasBaseline = true
      state.baseline = total
    }
    state.seen = true
    state.lastTotal = total
    state.lastStep = last
    state.lastWindow = window
    run.tokenUsage.set(key, state)

    emit({
      type: 'token_usage',
      ...(turnId === undefined ? {} : { turnId }),
      turn: toAgentTokenUsage(state.turn),
      context: { tokens: contextTokens, window, estimated: true },
    })
  }

  /** Отклоняет неподдерживаемый серверный запрос Codex без зависания протокола. */
  private rejectServerRequest(
    run: ActiveCodexRun,
    id: unknown,
    method: unknown,
  ): void {
    if (typeof id !== 'number' && typeof id !== 'string') {
      return
    }
    try {
      this.send(run, {
        id,
        error: {
          code: -32601,
          message: `Запрос Codex ${String(method)} не поддерживается`,
        },
      })
    } catch {
      // Процесс уже закрывается; отвечать некуда.
    }
  }

  /** Проверяет, что уведомление относится к текущему треду и ходу этого процесса. */
  private belongsToRun(
    run: ActiveCodexRun,
    params: Record<string, unknown>,
  ): boolean {
    const threadId = stringField(params, 'threadId')
    if (
      run.threadId !== undefined &&
      threadId !== undefined &&
      threadId !== run.threadId
    ) {
      return false
    }
    const turnId = stringField(params, 'turnId')
    if (
      run.turnId !== undefined &&
      turnId !== undefined &&
      turnId !== run.turnId
    ) {
      return false
    }
    return true
  }

  /** Запрашивает штатное прерывание хода, не задерживая завершение процесса. */
  private interruptTurn(run: ActiveCodexRun): void {
    if (run.threadId === undefined || run.turnId === undefined || run.closed) {
      return
    }
    void this.request(run, 'turn/interrupt', {
      threadId: run.threadId,
      turnId: run.turnId,
    }).catch(() => undefined)
  }

  /** Помечает протокольную ошибку текущего хода и останавливает его процесс. */
  private failProtocol(run: ActiveCodexRun, error: unknown): void {
    run.terminal ??= failedResult(
      'protocol_error',
      'Codex вернул некорректный JSON-RPC',
      error instanceof Error ? error.message : String(error),
    )
    this.terminate(run)
  }

  /** Отклоняет все ожидающие RPC-ответы после закрытия процесса. */
  private rejectPendingRequests(run: ActiveCodexRun, message: string): void {
    for (const pending of run.pendingRequests.values()) {
      pending.reject(new Error(message))
    }
    run.pendingRequests.clear()
  }

  /** Финально классифицирует выход процесса и не оставляет ход без результата. */
  private handleClose(
    run: ActiveCodexRun,
    code: number | null,
    signal: NodeJS.Signals | null,
  ): void {
    if (run.closed) {
      return
    }
    run.closed = true
    this.activeRuns.delete(run)
    if (run.killTimer !== undefined) {
      clearTimeout(run.killTimer)
    }

    if (run.cancelled) {
      run.finish({ status: 'cancelled' })
    } else if (run.terminal !== undefined) {
      run.finish(run.terminal)
    } else {
      const diagnostic = redactSecrets(run.stderr.toString('utf8'))
      run.finish(
        failedResult(
          'process_failure',
          'Процесс Codex завершился без результата',
          `code=${String(code)}, signal=${String(signal)}${diagnostic.length === 0 ? '' : `, stderr=${diagnostic}`}`,
        ),
      )
    }
  }

  /** Закрывает stdin и завершает всю группу процессов Codex с принудительным резервом. */
  private terminate(run: ActiveCodexRun): void {
    if (run.closed || run.killTimer !== undefined) {
      return
    }
    run.child.stdin.end()
    signalProcessGroup(run.child, 'SIGTERM')
    run.killTimer = setTimeout(() => {
      signalProcessGroup(run.child, 'SIGKILL')
    }, this.killTimeoutMs)
    run.killTimer.unref()
  }

  /** Готовит базовое окружение дочернего Codex: процесс, CODEX_HOME и CI. */
  private buildProcessEnvironment(agentId?: string): NodeJS.ProcessEnv {
    const environment: NodeJS.ProcessEnv = { ...this.environment }
    environment.CODEX_HOME = this.homeDirectory
    environment.CI = '1'
    const normalizedAgentId = agentId?.trim()
    if (normalizedAgentId !== undefined && normalizedAgentId.length > 0) {
      environment.LOCAL_AI_AGENT_ID = normalizedAgentId
    }
    return environment
  }

  /** Передаёт Codex окружение процесса, CODEX_HOME, адресата запроса и отладку запросов. */
  private buildEnvironment(request: CoreCodexTurnRequest): NodeJS.ProcessEnv {
    const environment = this.buildProcessEnvironment(request.agentId)
    const agentName = request.agentName?.trim()
    if (agentName !== undefined && agentName.length > 0) {
      environment.LOCAL_AI_AGENT_NAME = agentName
    }
    if (request.debugRequests === true) {
      environment.CODEX_ROLLOUT_TRACE_ROOT = join(
        this.homeDirectory,
        'rollout-traces',
      )
    } else {
      // Отладка выключена: не наследуем переменную из окружения сервера.
      delete environment.CODEX_ROLLOUT_TRACE_ROOT
    }
    return environment
  }
}

/**
 * Короткоживущая JSON-RPC-сессия app-server для чтения данных без хода:
 * отправляет запросы по stdin, разбирает ответы из stdout и закрывает процесс.
 */
class CodexReadSession {
  private readonly pending = new Map<number, PendingRequest>()
  private readonly decoder: JsonLineDecoder
  private readonly exited: Promise<void>
  private nextId = 1
  private closed = false

  /** Подписывается на stdout и завершение дочернего процесса Codex. */
  constructor(
    private readonly child: ChildProcessWithoutNullStreams,
    maxLineBytes: number | undefined,
    private readonly killTimeoutMs: number,
    private readonly timeoutMs: number,
  ) {
    this.decoder = new JsonLineDecoder(maxLineBytes)
    this.exited = new Promise<void>((resolve) => {
      child.once('close', () => resolve())
    })
    child.stdin.on('error', () => undefined)
    child.stdout.on('data', (chunk: Buffer) => {
      try {
        for (const line of this.decoder.push(chunk)) {
          this.handleLine(line)
        }
      } catch (error) {
        this.fail(error instanceof Error ? error : new Error(String(error)))
      }
    })
    child.on('error', (error) => {
      this.fail(new Error(`Не удалось запустить Codex: ${error.message}`))
    })
    child.on('close', () => {
      this.fail(new Error('Соединение с Codex закрыто'))
    })
  }

  /** Отправляет запрос и ждёт парный ответ; по таймауту закрывает сессию. */
  request(
    method: string,
    params: Readonly<Record<string, unknown>>,
  ): Promise<unknown> {
    if (this.closed) {
      return Promise.reject(new Error('Соединение с Codex закрыто'))
    }
    const id = this.nextId++
    return new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.fail(
          new Error(`Codex не ответил на ${method} за ${this.timeoutMs} мс`),
        )
      }, this.timeoutMs)

      timer.unref()
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer)
          resolve(value)
        },
        reject: (error) => {
          clearTimeout(timer)
          reject(error)
        },
      })
      try {
        this.child.stdin.write(`${JSON.stringify({ id, method, params })}\n`)
      } catch (error) {
        this.fail(error instanceof Error ? error : new Error(String(error)))
      }
    })
  }

  /** Аккуратно закрывает stdin и завершает процесс Codex с резервным SIGKILL. */
  async close(): Promise<void> {
    if (!this.closed) {
      this.closed = true
      this.rejectPending(new Error('Соединение с Codex закрыто'))
      this.terminate()
    }
    await this.exited
  }

  /** Разбирает один JSON-RPC-кадр: ответ сопоставляется ожидающему запросу. */
  private handleLine(line: string): void {
    if (line.trim().length === 0) {
      return
    }
    const parsed: unknown = JSON.parse(line)
    if (!isRecord(parsed)) {
      throw new Error('JSON-RPC-кадр Codex не является объектом')
    }
    if (parsed.id !== undefined && parsed.method !== undefined) {
      // Серверные запросы при чтении не ожидаются: отвечаем отказом.
      this.write({
        id: parsed.id,
        error: { code: -32601, message: 'Метод не поддерживается' },
      })
      return
    }
    const id = typeof parsed.id === 'number' ? parsed.id : undefined
    if (id === undefined) {
      return
    }
    const pending = this.pending.get(id)
    if (pending === undefined) {
      return
    }
    this.pending.delete(id)
    if (parsed.error !== undefined) {
      pending.reject(new CodexRpcError(parsed.error))
    } else {
      pending.resolve(parsed.result)
    }
  }

  /** Передаёт кадр в stdin, не роняя вызывающий код при обрыве соединения. */
  private write(message: Readonly<Record<string, unknown>>): void {
    if (this.closed) {
      return
    }
    try {
      this.child.stdin.write(`${JSON.stringify(message)}\n`)
    } catch (error) {
      this.fail(error instanceof Error ? error : new Error(String(error)))
    }
  }

  /** Завершает сессию и отклоняет все ожидающие запросы одной ошибкой. */
  private fail(error: Error): void {
    if (this.closed) {
      return
    }
    this.closed = true
    this.rejectPending(error)
    this.terminate()
  }

  /** Отклоняет ожидающие запросы, чтобы не оставлять висящих промисов. */
  private rejectPending(error: Error): void {
    for (const pending of this.pending.values()) {
      pending.reject(error)
    }
    this.pending.clear()
  }

  /** Закрывает stdin и завершает группу процессов Codex. */
  private terminate(): void {
    if (this.child.exitCode !== null || this.child.signalCode !== null) {
      return
    }
    this.child.stdin.end()
    signalProcessGroup(this.child, 'SIGTERM')
    const timer = setTimeout(() => {
      if (this.child.exitCode === null && this.child.signalCode === null) {
        signalProcessGroup(this.child, 'SIGKILL')
      }
    }, this.killTimeoutMs)

    timer.unref()
  }
}

/** Имя настройки Codex допускает вложенные пути через точку. */
const CODEX_CONFIG_KEY_PATTERN = /^[A-Za-z0-9_.-]+$/

/** Аргументы запуска app-server, общие для ходов и чтения данных. */
const APP_SERVER_ARGS = ['app-server', '--listen', 'stdio://'] as const

/**
 * Переопределения `config.toml`, которые ядро передаёт Codex всегда и поверх
 * любых настроек. Плагины отключены: их каталог синхронизируется Codex сам
 * при старте app-server, а короткоживущий процесс не успевает его докачать.
 */
const FORCED_CODEX_CONFIG_ARGS = ['-c', 'features.plugins=false'] as const

/** Собирает аргументы app-server, добавляя переопределения `config.toml` через `-c`. */
function buildAppServerArgs(request: CoreCodexTurnRequest): string[] {
  const args: string[] = [...APP_SERVER_ARGS]
  const config = request.config
  if (config !== undefined) {
    for (const key of Object.keys(config).sort()) {
      const value = config[key]
      if (value === undefined) {
        continue
      }
      if (!CODEX_CONFIG_KEY_PATTERN.test(key)) {
        throw new Error(`Недопустимый ключ настройки Codex: ${key}`)
      }
      args.push('-c', `${key}=${formatConfigValue(value)}`)
    }
  }
  args.push(...FORCED_CODEX_CONFIG_ARGS)
  return args
}

/** Переводит скалярное значение в TOML-литерал, понятный параметру `-c`. */
function formatConfigValue(value: CoreCodexConfigValue): string {
  if (typeof value === 'string') {
    return JSON.stringify(value)
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new Error('Числовая настройка Codex должна быть конечной')
  }
  return String(value)
}

/** Потоково собирает JSONL-кадры, поддерживая неполные строки и разорванный UTF-8. */
export class JsonLineDecoder {
  private chunks: Buffer[] = []
  private totalBytes = 0
  private scannedBytes = 0

  /**
   * Создаёт декодер; `maxLineBytes` — необязательный предел размера одного
   * кадра. Без значения размер кадра не ограничивается.
   */
  constructor(private readonly maxLineBytes?: number) {}

  /** Возвращает завершённые кадры из очередного разорванного chunk stdout. */
  push(chunk: Buffer): readonly string[] {
    if (chunk.length > 0) {
      this.chunks.push(chunk)
      this.totalBytes += chunk.length
    }
    const lines: string[] = []
    for (;;) {
      const newline = this.findNewline()
      if (newline < 0) {
        this.scannedBytes = this.totalBytes
        break
      }
      this.assertWithinLimit(
        newline,
        'Строка протокола превышает допустимый размер',
      )
      const frame = this.take(newline + 1)
      lines.push(frame.subarray(0, newline).toString('utf8').replace(/\r$/, ''))
    }
    this.assertWithinLimit(
      this.totalBytes,
      'Незавершённая строка протокола превышает допустимый размер',
    )
    return lines
  }

  /** Возвращает последний валидный кадр без перевода строки при закрытии stdout. */
  finish(): string | undefined {
    if (this.totalBytes === 0) {
      return undefined
    }
    this.assertWithinLimit(
      this.totalBytes,
      'Последняя строка протокола превышает допустимый размер',
    )
    const frame = this.take(this.totalBytes)
    return frame.toString('utf8').replace(/\r$/, '')
  }

  /** Ищет перевод строки в ещё не просканированной части буфера. */
  private findNewline(): number {
    let offset = 0
    for (const chunk of this.chunks) {
      const end = offset + chunk.length
      if (end > this.scannedBytes) {
        const index = chunk.indexOf(
          0x0a,
          Math.max(0, this.scannedBytes - offset),
        )

        if (index >= 0) {
          return offset + index
        }
      }
      offset = end
    }
    return -1
  }

  /** Забирает первые `byteLength` байт из буфера, не копируя весь остаток. */
  private take(byteLength: number): Buffer {
    const parts: Buffer[] = []
    let remaining = byteLength
    while (remaining > 0) {
      const chunk = this.chunks[0]
      if (chunk === undefined) {
        break
      }
      if (chunk.length <= remaining) {
        parts.push(chunk)
        this.chunks.shift()
        remaining -= chunk.length
      } else {
        parts.push(chunk.subarray(0, remaining))
        this.chunks[0] = chunk.subarray(remaining)
        remaining = 0
      }
    }
    this.totalBytes -= byteLength
    this.scannedBytes = 0
    const only = parts[0]
    if (parts.length === 1 && only !== undefined) {
      return only
    }
    return Buffer.concat(parts, byteLength)
  }

  /** Проверяет размер кадра, только если предел задан явно. */
  private assertWithinLimit(bytes: number, message: string): void {
    if (this.maxLineBytes !== undefined && bytes > this.maxLineBytes) {
      throw new Error(message)
    }
  }
}

/** Размер страницы `thread/turns/list` при чтении истории треда. */
const READ_TURNS_PAGE_SIZE = 25

/** Предел страниц `thread/turns/list` за одно чтение, защита от зацикливания курсора. */
const READ_TURNS_MAX_PAGES = 200

/**
 * Читает переписку треда страницами `thread/turns/list` с конца истории:
 * при `limit` останавливается, как только набрано достаточно сообщений.
 */
async function readThreadMessages(
  session: CodexReadSession,
  thread: CoreCodexThreadSummary,
  limit: number | undefined,
): Promise<{
  readonly messages: readonly CoreCodexThreadMessage[]
  readonly warning?: string
}> {
  const messageLimit =
    limit === undefined ? undefined : Math.max(0, Math.trunc(limit))

  if (messageLimit === 0) {
    return { messages: [] }
  }
  const turns: unknown[] = []
  let collected = 0
  let cursor: string | null = null
  for (let page = 0; page < READ_TURNS_MAX_PAGES; page += 1) {
    let parsed: CoreCodexTurnsPage
    try {
      const result = await session.request('thread/turns/list', {
        threadId: thread.id,
        limit: READ_TURNS_PAGE_SIZE,
        sortDirection: 'desc',
        itemsView: 'full',
        ...(cursor === null ? {} : { cursor }),
      })

      parsed = mapCoreCodexTurnsList(result)
    } catch (error) {
      if (turns.length === 0) {
        throw error
      }
      return {
        messages: selectCoreCodexThreadMessages(
          mapCoreCodexThreadMessages(turns, thread.updatedAt),
          limit,
        ),
        warning: `Часть истории диалога не загружена: ${error instanceof Error ? error.message : String(error)}`,
      }
    }
    turns.push(...parsed.turns)
    collected += mapCoreCodexThreadMessages(
      parsed.turns,
      thread.updatedAt,
    ).length
    cursor = parsed.nextCursor
    if (
      cursor === null ||
      (messageLimit !== undefined && collected >= messageLimit)
    ) {
      cursor = null
      break
    }
  }
  const messages = selectCoreCodexThreadMessages(
    mapCoreCodexThreadMessages(turns, thread.updatedAt),
    limit,
  )

  return cursor === null
    ? { messages }
    : {
        messages,
        warning:
          'История диалога загружена не полностью: слишком много страниц',
      }
}

/** Создаёт уже завершённую заглушку для вызова после остановки менеджера. */
function completedRun(result: AgentTurnResult): CoreCodexTurnRun {
  return {
    completion: Promise.resolve(result),
    cancel: async () => undefined,
  }
}

/** Создаёт ошибку с отдельным пользовательским и техническим сообщением. */
function failedResult(
  code: AgentError['code'],
  message: string,
  diagnostic?: string,
): AgentTurnResult {
  return {
    status: 'failed',
    error: {
      code,
      message,
      ...(diagnostic === undefined || diagnostic.length === 0
        ? {}
        : { diagnostic: redactSecrets(diagnostic).slice(0, 4_000) }),
    },
  }
}

/** Извлекает id из вложенного объекта ответа Codex. */
function nestedStringId(
  value: unknown,
  field: 'thread' | 'turn',
): string | undefined {
  if (!isRecord(value)) {
    return undefined
  }
  const nested = value[field]
  return isRecord(nested) ? stringField(nested, 'id') : undefined
}

/** Преобразует JSON-RPC error в читаемое сообщение без раскрытия секретов. */
function rpcErrorMessage(value: unknown): string {
  if (isRecord(value)) {
    return stringField(value, 'message') ?? JSON.stringify(value)
  }
  return String(value)
}

/** Ошибка JSON-RPC, которую Codex вернул в ответ на запрос. */
class CodexRpcError extends Error {
  readonly code: number | undefined

  /** Сохраняет код и сообщение ошибки Codex для классификации сбоев. */
  constructor(error: unknown) {
    super(rpcErrorMessage(error))
    this.name = 'CodexRpcError'
    this.code =
      isRecord(error) && typeof error.code === 'number' ? error.code : undefined
  }
}

/** Проверяет, что ошибка Codex означает отсутствие треда или некорректный его id. */
function isUnknownThreadError(error: unknown): boolean {
  if (!(error instanceof CodexRpcError)) {
    return false
  }
  const message = error.message.toLowerCase()
  return (
    message.includes('thread not loaded') ||
    message.includes('invalid thread id')
  )
}

/** Формирует параметры JSON-RPC `initialize` с clientInfo ядра Local AI. */
function initializeParams(
  agentId: string | undefined,
): Readonly<Record<string, unknown>> {
  return {
    clientInfo: {
      name: codexAgentOriginator(agentId),
      title: 'Ядро Local AI',
      version: '0.1.0',
    },
    capabilities: null,
  }
}

/** Проверяет, что Codex сообщил об отсутствии сохранённого rollout-файла. */
function isMissingThreadError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.toLowerCase().includes('no rollout found for thread id')
  )
}

/** Определяет элементы Codex, которые представляют вызовы инструментов. */
function isToolItem(type: string): boolean {
  return [
    'fileChange',
    'mcpToolCall',
    'dynamicToolCall',
    'collabAgentToolCall',
    'webSearch',
  ].includes(type)
}

/** Возвращает стабильное имя инструмента для события задачи. */
function toolItemName(value: Record<string, unknown>): string {
  const type = stringField(value, 'type') ?? 'tool'
  if (type === 'mcpToolCall' || type === 'dynamicToolCall') {
    const server = stringField(value, 'server')
    const tool = stringField(value, 'tool')
    return [server, tool].filter((part) => part !== undefined).join('.')
  }
  return type
}

/** Определяет ошибку в завершённом элементе инструментального действия. */
function isFailedToolItem(value: Record<string, unknown>): boolean {
  const status = stringField(value, 'status')
  return status === 'failed' || status === 'declined' || value.success === false
}

/** Посылает сигнал группе процессов, а на Windows ограничивается самим процессом. */
function signalProcessGroup(
  child: ChildProcessWithoutNullStreams,
  signal: NodeJS.Signals,
): void {
  if (child.pid === undefined) {
    return
  }
  if (process.platform !== 'win32') {
    try {
      process.kill(-child.pid, signal)
      return
    } catch {
      // Группа могла уже завершиться; резервный сигнал относится к самому процессу.
    }
  }
  if (!child.killed) {
    child.kill(signal)
  }
}

/** Удаляет типовые токены из stderr, прежде чем сохранить диагностику хода. */
function redactSecrets(value: string): string {
  return value
    .replace(/\b(sk-|Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .replace(/(api[_-]?key["'\s:=]+)[^\s,"']+/gi, '$1[REDACTED]')
}

/** Извлекает строковое поле из непроверенного JSON-события Codex. */
function stringField(
  record: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = record[key]
  return typeof value === 'string' ? value : undefined
}

/** Извлекает числовое поле из непроверенного JSON-события Codex. */
function numericField(
  record: Record<string, unknown>,
  key: string,
): number | undefined {
  const value = record[key]
  return typeof value === 'number' ? value : undefined
}

/** Извлекает безопасное сообщение об ошибке из поля error или message. */
function technicalMessage(record: Record<string, unknown>): string | undefined {
  const nested = record.error
  if (isRecord(nested)) {
    return stringField(nested, 'message') ?? JSON.stringify(nested)
  }
  return stringField(record, 'message')
}

/** Проверяет JSON-объект перед чтением полей события. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Читает разбивку токенов Codex, подставляя нули вместо отсутствующих полей. */
function readTokenBreakdown(
  record: Record<string, unknown>,
): TokenUsageBreakdown {
  return {
    inputTokens: nonNegativeNumber(record.inputTokens),
    cachedInputTokens: nonNegativeNumber(record.cachedInputTokens),
    cacheWriteInputTokens: nonNegativeNumber(record.cacheWriteInputTokens),
    outputTokens: nonNegativeNumber(record.outputTokens),
    reasoningOutputTokens: nonNegativeNumber(record.reasoningOutputTokens),
    totalTokens: nonNegativeNumber(record.totalTokens),
  }
}

/** Создаёт пустое накопление расхода для нового хода. */
function createTurnTokenUsageState(): TurnTokenUsageState {
  const zero = emptyBreakdown()
  return {
    hasBaseline: false,
    baseline: zero,
    turn: zero,
    seen: false,
    lastTotal: zero,
    lastStep: zero,
    lastWindow: null,
  }
}

/** Возвращает нулевую разбивку токенов. */
function emptyBreakdown(): TokenUsageBreakdown {
  return {
    inputTokens: 0,
    cachedInputTokens: 0,
    cacheWriteInputTokens: 0,
    outputTokens: 0,
    reasoningOutputTokens: 0,
    totalTokens: 0,
  }
}

/** Покомпонентно вычитает baseline, ограничивая разницу нулём. */
function subtractBreakdown(
  value: TokenUsageBreakdown,
  base: TokenUsageBreakdown,
): TokenUsageBreakdown {
  return {
    inputTokens: Math.max(0, value.inputTokens - base.inputTokens),
    cachedInputTokens: Math.max(
      0,
      value.cachedInputTokens - base.cachedInputTokens,
    ),
    cacheWriteInputTokens: Math.max(
      0,
      value.cacheWriteInputTokens - base.cacheWriteInputTokens,
    ),
    outputTokens: Math.max(0, value.outputTokens - base.outputTokens),
    reasoningOutputTokens: Math.max(
      0,
      value.reasoningOutputTokens - base.reasoningOutputTokens,
    ),
    totalTokens: Math.max(0, value.totalTokens - base.totalTokens),
  }
}

/** Покомпонентно складывает расход токенов. */
function addBreakdown(
  value: TokenUsageBreakdown,
  delta: TokenUsageBreakdown,
): TokenUsageBreakdown {
  return {
    inputTokens: value.inputTokens + delta.inputTokens,
    cachedInputTokens: value.cachedInputTokens + delta.cachedInputTokens,
    cacheWriteInputTokens:
      value.cacheWriteInputTokens + delta.cacheWriteInputTokens,
    outputTokens: value.outputTokens + delta.outputTokens,
    reasoningOutputTokens:
      value.reasoningOutputTokens + delta.reasoningOutputTokens,
    totalTokens: value.totalTokens + delta.totalTokens,
  }
}

/** Проверяет, что разбивка не содержит ненулевых компонент. */
function isZeroBreakdown(value: TokenUsageBreakdown): boolean {
  return (
    value.inputTokens === 0 &&
    value.cachedInputTokens === 0 &&
    value.cacheWriteInputTokens === 0 &&
    value.outputTokens === 0 &&
    value.reasoningOutputTokens === 0 &&
    value.totalTokens === 0
  )
}

/** Сравнивает две разбивки токенов покомпонентно. */
function sameBreakdown(
  left: TokenUsageBreakdown,
  right: TokenUsageBreakdown,
): boolean {
  return (
    left.inputTokens === right.inputTokens &&
    left.cachedInputTokens === right.cachedInputTokens &&
    left.cacheWriteInputTokens === right.cacheWriteInputTokens &&
    left.outputTokens === right.outputTokens &&
    left.reasoningOutputTokens === right.reasoningOutputTokens &&
    left.totalTokens === right.totalTokens
  )
}

/** Преобразует внутреннюю разбивку в контракт адаптера. */
function toAgentTokenUsage(value: TokenUsageBreakdown): AgentTokenUsage {
  return {
    inputTokens: value.inputTokens,
    cachedInputTokens: value.cachedInputTokens,
    cacheWriteInputTokens: value.cacheWriteInputTokens,
    outputTokens: value.outputTokens,
    reasoningOutputTokens: value.reasoningOutputTokens,
    totalTokens: value.totalTokens,
  }
}

/** Читает положительное конечное число или возвращает null. */
function positiveNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : null
}

/** Читает неотрицательное конечное число, подставляя ноль. */
function nonNegativeNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : 0
}

/** Приводит произвольный JSON CLI к строгому сериализуемому типу контракта. */
function toAgentJson(value: unknown): AgentJsonValue {
  if (
    value === null ||
    typeof value === 'boolean' ||
    typeof value === 'string'
  ) {
    return value
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : String(value)
  }
  if (Array.isArray(value)) {
    return value.map((item) => toAgentJson(item))
  }
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, toAgentJson(item)]),
    )
  }
  return String(value)
}
