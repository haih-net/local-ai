// @vitest-environment node

import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { zstdCompressSync } from 'node:zlib'
import Database from 'better-sqlite3'
import { createClient } from 'graphql-ws'
import type { Knex } from 'knex'

import { createCoreServer } from './createCoreServer'
import { createDatabase } from './database'

/** Поднимает локальный каталог моделей с заданным context_length. */
async function startModelCatalog(
  contextLength: number,
): Promise<{ readonly baseUrl: string; readonly close: () => Promise<void> }> {
  const server = createServer((request, response) => {
    if (request.url === '/v1/models') {
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(
        JSON.stringify({
          data: [{ id: 'local-model', context_length: contextLength }],
        }),
      )
      return
    }
    response.writeHead(404).end()
  })

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address() as AddressInfo
  return {
    baseUrl: `http://127.0.0.1:${address.port}/v1`,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    },
  }
}

/** Создаёт отдельную SQLite-базу в памяти для изолированного теста. */
function createInMemoryDatabase(): Knex {
  vi.stubEnv('DATABASE_CLIENT', 'sqlite')
  vi.stubEnv('DATABASE_FILENAME', ':memory:')
  return createDatabase()
}

/** Создаёт конфигурацию и агента через GraphQL и возвращает его идентификатор. */
async function createTestAgent(endpoint: string): Promise<string> {
  const configuration = await queryGraphql<{
    readonly createAgentConfig: { readonly id: string }
  }>(
    endpoint,
    `mutation($configText: String!) {
      createAgentConfig(
        name: "Основная конфигурация"
        folder: ".codex"
        configText: $configText
      ) { id }
    }`,
    { configText: 'model = "gpt-5"\n' },
  )

  const data = await queryGraphql<{
    readonly createAgent: { readonly id: string }
  }>(
    endpoint,
    `mutation($configId: String!) {
      createAgent(name: "Тестовый агент", configId: $configId) { id }
    }`,
    { configId: configuration.createAgentConfig.id },
  )

  return data.createAgent.id
}

/** Пишет файл состояния Codex `state_5.sqlite` со списком тредов. */
async function writeCodexStateThreads(
  home: string,
  threads: ReadonlyArray<{
    readonly id: string
    readonly name: string | null
    readonly preview: string
    readonly createdAt: number
    readonly updatedAt: number
    readonly originator: string
    readonly parentThreadId?: string
    readonly tokensUsed?: number
  }>,
): Promise<void> {
  await mkdir(home, { recursive: true })
  const db = new Database(join(home, 'state_5.sqlite'))
  try {
    db.exec(`CREATE TABLE threads (
      id TEXT PRIMARY KEY, rollout_path TEXT, created_at INTEGER, updated_at INTEGER,
      tokens_used INTEGER, originator TEXT, cwd TEXT, archived INTEGER,
      name TEXT, title TEXT, preview TEXT
    )`)
    db.exec(`CREATE TABLE thread_spawn_edges (
      parent_thread_id TEXT NOT NULL, child_thread_id TEXT PRIMARY KEY
    )`)
    const insertThread = db.prepare(
      `INSERT INTO threads (id, rollout_path, created_at, updated_at, tokens_used,
        originator, cwd, archived, name, title, preview)
       VALUES (@id, NULL, @createdAt, @updatedAt, @tokensUsed, @originator, '/repo', 0,
        @name, NULL, @preview)`,
    )

    const insertEdge = db.prepare(
      'INSERT INTO thread_spawn_edges (parent_thread_id, child_thread_id) VALUES (?, ?)',
    )

    for (const thread of threads) {
      insertThread.run({
        id: thread.id,
        createdAt: thread.createdAt,
        updatedAt: thread.updatedAt,
        tokensUsed: thread.tokensUsed ?? 0,
        originator: thread.originator,
        name: thread.name,
        preview: thread.preview,
      })
      if (thread.parentThreadId !== undefined) {
        insertEdge.run(thread.parentThreadId, thread.id)
      }
    }
  } finally {
    db.close()
  }
}

interface GraphqlErrorView {
  readonly message: string
  readonly extensions?: { readonly code?: string }
}

interface GraphqlResponse<T> {
  readonly data?: T
  readonly errors?: ReadonlyArray<GraphqlErrorView>
}

interface TaskView {
  readonly id: string
  readonly status: string
  readonly result: string | null
}

/** Выполняет HTTP-операцию GraphQL и возвращает типизированный ответ теста. */
async function queryGraphql<T>(
  endpoint: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })

  const body = (await response.json()) as GraphqlResponse<T>
  if (!response.ok || body.errors !== undefined) {
    throw new Error(body.errors?.[0]?.message ?? `HTTP ${response.status}`)
  }
  if (body.data === undefined) {
    throw new Error('GraphQL не вернул data')
  }
  return body.data
}

/** Выполняет GraphQL-запрос и возвращает и данные, и ошибки как есть. */
async function requestGraphql<T>(
  endpoint: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<GraphqlResponse<T>> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })

  return (await response.json()) as GraphqlResponse<T>
}

/** Создаёт второго и следующих агентов на уже существующей конфигурации. */
async function createAgentOnConfig(
  endpoint: string,
  name: string,
): Promise<string> {
  const configurations = await queryGraphql<{
    readonly agentConfigs: ReadonlyArray<{ readonly id: string }>
  }>(endpoint, '{ agentConfigs { id } }')

  const configId = configurations.agentConfigs[0]?.id
  if (configId === undefined) {
    throw new Error('В тесте нет ни одной конфигурации агента')
  }

  const data = await queryGraphql<{
    readonly createAgent: { readonly id: string }
  }>(
    endpoint,
    `mutation($configId: String!, $name: String!) {
      createAgent(name: $name, configId: $configId) { id }
    }`,
    { configId, name },
  )

  return data.createAgent.id
}

/** Создаёт исполняемый Codex-заглушку для API-сценариев без сетевой модели. */
async function createFakeCodex(directory: string): Promise<string> {
  const binary = join(directory, 'fake-codex')
  await writeFile(
    binary,
    `#!/usr/bin/env node
const readline = require('node:readline')

function send(value) {
  process.stdout.write(JSON.stringify(value) + '\\n')
}

function complete(threadId, prompt) {
  if (prompt === 'CANCEL') return

  send({
    method: 'item/agentMessage/delta',
    params: { threadId, turnId: 'api-turn', itemId: 'answer', delta: prompt === 'STREAM' ? 'Часть ' : 'API ' },
  })
  const finish = () => {
    if (prompt === 'STREAM') {
      send({
        method: 'item/agentMessage/delta',
        params: { threadId, turnId: 'api-turn', itemId: 'answer', delta: 'ответа' },
      })
    }
    send({
      method: 'item/completed',
      params: {
        threadId,
        turnId: 'api-turn',
        item: { id: 'answer', type: 'agentMessage', text: prompt === 'STREAM' ? 'Часть ответа' : 'API ответ' },
      },
    })
    if (prompt === 'STREAM' || prompt === 'EXTERNAL') {
      send({
        method: 'thread/tokenUsage/updated',
        params: {
          threadId,
          turnId: 'api-turn',
          tokenUsage: {
            total: { totalTokens: 27896, inputTokens: 27600, cachedInputTokens: 26500, cacheWriteInputTokens: 0, outputTokens: 296, reasoningOutputTokens: 160 },
            last: { totalTokens: 27896, inputTokens: 27600, cachedInputTokens: 26500, cacheWriteInputTokens: 0, outputTokens: 296, reasoningOutputTokens: 160 },
            modelContextWindow: prompt === 'EXTERNAL' ? 258400 : 122000,
          },
        },
      })
    }
    send({
      method: 'turn/completed',
      params: { threadId, turn: { id: 'api-turn', status: 'completed', error: null } },
    })
  }
  if (prompt === 'STREAM') {
    setTimeout(finish, 500)
  } else {
    finish()
  }
}

readline.createInterface({ input: process.stdin }).on('line', (line) => {
  const message = JSON.parse(line)
  if (message.method === 'initialize') {
    const fs = require('node:fs')
    const path = require('node:path')
    fs.writeFileSync(
      path.join(process.cwd(), 'trace-root.json'),
      JSON.stringify({
        rolloutTraceRoot: process.env.CODEX_ROLLOUT_TRACE_ROOT || null,
      }),
    )
    send({ id: message.id, result: {} })
    return
  }
  if (message.method === 'thread/start') {
    send({ id: message.id, result: { thread: { id: 'api-thread' } } })
    return
  }
  if (message.method === 'thread/resume') {
    send({ id: message.id, result: { thread: { id: message.params.threadId } } })
    return
  }
  if (message.method === 'turn/start') {
    send({ id: message.id, result: { turn: { id: 'api-turn' } } })
    complete(message.params.threadId, message.params.input[0].text)
    return
  }
  if (message.method === 'thread/read') {
    const fs = require('node:fs')
    const path = require('node:path')
    const threadId = message.params.threadId
    const errorsFile = path.join(process.cwd(), 'thread-read-errors.json')
    const errors = fs.existsSync(errorsFile)
      ? JSON.parse(fs.readFileSync(errorsFile, 'utf8'))
      : []
    if (errors.includes(threadId)) {
      send({
        id: message.id,
        error: { code: -32603, message: 'Внутренняя ошибка Codex' },
      })
      return
    }
    const historyFile = path.join(process.cwd(), 'thread-history.json')
    const threads = fs.existsSync(historyFile)
      ? JSON.parse(fs.readFileSync(historyFile, 'utf8'))
      : {}
    const thread = threads[threadId]
    if (thread === undefined) {
      send({
        id: message.id,
        error: { code: -32600, message: 'thread not loaded: ' + threadId },
      })
      return
    }
    send({ id: message.id, result: { thread: Object.assign({}, thread, { turns: [] }) } })
    return
  }
  if (message.method === 'thread/turns/list') {
    const fs = require('node:fs')
    const path = require('node:path')
    const historyFile = path.join(process.cwd(), 'thread-history.json')
    const threads = fs.existsSync(historyFile)
      ? JSON.parse(fs.readFileSync(historyFile, 'utf8'))
      : {}
    const thread = threads[message.params.threadId]
    if (thread === undefined) {
      send({
        id: message.id,
        error: { code: -32600, message: 'thread not loaded: ' + message.params.threadId },
      })
      return
    }
    const turnsErrorsFile = path.join(process.cwd(), 'thread-turns-errors.json')
    const turnsErrors = fs.existsSync(turnsErrorsFile)
      ? JSON.parse(fs.readFileSync(turnsErrorsFile, 'utf8'))
      : []
    if (turnsErrors.includes(message.params.threadId) && message.params.cursor !== undefined) {
      send({
        id: message.id,
        error: { code: -32603, message: 'Внутренняя ошибка Codex' },
      })
      return
    }
    const all = (thread.turns || []).slice().reverse()
    const offset = message.params.cursor === undefined ? 0 : Number(message.params.cursor)
    const limit = message.params.limit === undefined ? 25 : message.params.limit
    const page = all.slice(offset, offset + limit)
    const nextOffset = offset + page.length
    send({
      id: message.id,
      result: {
        data: page,
        nextCursor: nextOffset < all.length && page.length > 0 ? String(nextOffset) : null,
      },
    })
    return
  }
  if (message.method === 'turn/interrupt') {
    send({ id: message.id, result: {} })
  }
})
`,
    'utf8',
  )
  await chmod(binary, 0o755)
  return binary
}

/** Кодирует записи шарда payload'ов Codex: u16 len(id) | u64 len(body) | id | body. */
function encodeTraceShard(
  records: ReadonlyArray<{ readonly id: string; readonly body: string }>,
): Buffer {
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

interface TraceBundleCallFixture {
  readonly id: string
  readonly payloadId: string
  readonly timeMs: number
  readonly body: string
  readonly turnId?: string
}

/** Пишет синтетический trace-бандл Codex в `<homeDirectory>/rollout-traces`. */
async function writeTraceBundle(
  homeDirectory: string,
  options: {
    readonly traceId: string
    readonly threadId: string
    readonly calls: readonly TraceBundleCallFixture[]
  },
): Promise<void> {
  const directory = join(
    homeDirectory,
    'rollout-traces',
    `trace-${options.traceId}-${options.threadId}`,
  )

  await mkdir(join(directory, 'payloads'), { recursive: true })
  await writeFile(
    join(directory, 'manifest.json'),
    JSON.stringify({
      schema_version: 3,
      trace_id: options.traceId,
      rollout_id: options.threadId,
      root_thread_id: options.threadId,
      started_at_unix_ms: options.calls[0]?.timeMs ?? 0,
      raw_event_log: 'trace.jsonl',
      payloads_dir: 'payloads',
    }),
    'utf8',
  )
  const lines = options.calls.map((call, index) =>
    JSON.stringify({
      schema_version: 3,
      seq: index + 1,
      wall_time_unix_ms: call.timeMs,
      rollout_id: options.threadId,
      thread_id: options.threadId,
      codex_turn_id: call.turnId ?? null,
      payload: {
        type: 'inference_started',
        inference_call_id: call.id,
        thread_id: options.threadId,
        codex_turn_id: call.turnId,
        request_payload: {
          raw_payload_id: call.payloadId,
          kind: { type: 'inference_request' },
          shard: 1,
        },
      },
    }),
  )

  await writeFile(
    join(directory, 'trace.jsonl'),
    `${lines.join('\n')}\n`,
    'utf8',
  )
  await writeFile(
    join(directory, 'payloads', '000001.zst'),
    zstdCompressSync(
      encodeTraceShard(
        options.calls.map((call) => ({ id: call.payloadId, body: call.body })),
      ),
    ),
  )
}

/** Читает сохранённый фейковым Codex `CODEX_ROLLOUT_TRACE_ROOT` последнего хода. */
async function readLastTraceRoot(root: string): Promise<string | null> {
  const parsed = JSON.parse(
    await readFile(join(root, 'trace-root.json'), 'utf8'),
  ) as { readonly rolloutTraceRoot?: string | null }

  return parsed.rolloutTraceRoot ?? null
}

interface MessageInvocationView {
  readonly id: string
  readonly status: string
  readonly result: string | null
}

interface StreamedActivityEvent {
  readonly sequence: number
  readonly type: string
  readonly agentId?: string
  readonly providerId?: string
  readonly payload: Record<string, unknown>
}

/** Разбирает кадры SSE с событиями агента в массив объектов. */
function parseSseEvents(body: string): StreamedActivityEvent[] {
  return body.split('\n\n').flatMap((frame) =>
    frame
      .split('\n')
      .filter((line) => line.startsWith('data: '))
      .map((line) => JSON.parse(line.slice(6)) as StreamedActivityEvent),
  )
}

/** Ждёт, пока прямой вызов сообщения перейдёт в указанный статус. */
async function waitForInvocationStatus(
  endpoint: string,
  invocationId: string,
  status: string,
): Promise<MessageInvocationView> {
  const deadline = Date.now() + 3_000
  while (Date.now() < deadline) {
    const data = await queryGraphql<{
      readonly agentMessageInvocation: MessageInvocationView | null
    }>(
      endpoint,
      `query($id: String!) {
        agentMessageInvocation(id: $id) { id status result }
      }`,
      { id: invocationId },
    )

    if (data.agentMessageInvocation?.status === status) {
      return data.agentMessageInvocation
    }
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error(`Вызов ${invocationId} не перешёл в ${status}`)
}

/** Ждёт окончания хода, не опираясь на фиксированную задержку процесса. */
async function waitForTaskStatus(
  endpoint: string,
  taskId: string,
  status: string,
): Promise<TaskView> {
  const deadline = Date.now() + 2_000
  while (Date.now() < deadline) {
    const data = await queryGraphql<{ readonly agentTask: TaskView | null }>(
      endpoint,
      'query($id: String!) { agentTask(id: $id) { id status result } }',
      { id: taskId },
    )

    if (data.agentTask?.status === status) {
      return data.agentTask
    }
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error(`Задача ${taskId} не перешла в ${status}`)
}

describe('GraphQL API агентов', () => {
  it('отдаёт ответ сообщения через GraphQL и SSE, не создавая задачу', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-message-'))
    const binary = await createFakeCodex(root)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    const agentId = await createTestAgent(endpoint)
    const wsClient = createClient({
      url: server.websocketUrl,
      retryAttempts: 0,
    })

    try {
      const connected = new Promise<void>((resolve) => {
        wsClient.on('connected', () => resolve())
      })

      const activity = new Promise<
        ReadonlyArray<{
          readonly type: string
          readonly sessionId?: string
          readonly payload: { readonly content?: string }
        }>
      >((resolve, reject) => {
        const events: Array<{
          readonly type: string
          readonly sessionId?: string
          readonly payload: { readonly content?: string }
        }> = []

        const dispose = wsClient.subscribe<{
          readonly agentActivity: {
            readonly type: string
            readonly sessionId: string | null
            readonly payload: { readonly content?: string }
          }
        }>(
          {
            query: `subscription {
              agentActivity { type sessionId payload }
            }`,
          },
          {
            next: (message) => {
              const event = message.data?.agentActivity
              if (event === undefined) {
                return
              }
              events.push({
                type: event.type,
                ...(event.sessionId === null
                  ? {}
                  : { sessionId: event.sessionId }),
                payload: event.payload,
              })
              if (
                events.filter((item) => item.type === 'MESSAGE_COMPLETED')
                  .length === 2
              ) {
                dispose()
                resolve(events)
              }
            },
            error: reject,
            complete: () => undefined,
          },
        )
      })

      await connected

      const graphReply = await queryGraphql<{
        readonly sendAgentMessage: {
          readonly content: string
          readonly sessionId: string | null
        }
      }>(
        endpoint,
        `mutation($message: String!, $agentId: String!) {
          sendAgentMessage(agentId: $agentId, message: $message) {
            content
            sessionId
          }
        }`,
        { message: 'STREAM', agentId },
      )

      expect(graphReply.sendAgentMessage).toEqual({
        content: 'Часть ответа',
        sessionId: 'api-thread',
      })

      const streamResponse = await fetch(`${server.url}/agents/stream`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          agentId,
          sessionId: 'api-thread',
          message: 'STREAM',
        }),
      })

      expect(streamResponse.status).toBe(200)
      expect(streamResponse.headers.get('content-type')).toContain(
        'text/event-stream',
      )
      const streamBody = await streamResponse.text()
      const streamEvents = streamBody.split('\n\n').flatMap((frame) =>
        frame
          .split('\n')
          .filter((line) => line.startsWith('data: '))
          .map(
            (line) =>
              JSON.parse(line.slice(6)) as {
                readonly type: string
                readonly agentId?: string
                readonly providerId?: string
                readonly sessionId?: string
                readonly payload: { readonly content?: string }
              },
          ),
      )

      expect(streamEvents.map((event) => event.type)).toEqual(
        expect.arrayContaining([
          'message.accepted',
          'turn.started',
          'item.delta',
          'item.completed',
          'token.usage',
          'turn.completed',
          'message.completed',
        ]),
      )
      expect(
        streamEvents.find((event) => event.type === 'token.usage')?.payload,
      ).toMatchObject({
        turn: {
          inputTokens: 27600,
          cachedInputTokens: 26500,
          outputTokens: 296,
          totalTokens: 27896,
        },
        context: { tokens: 27600, window: 122000, estimated: false },
      })
      expect(streamEvents.at(-1)).toMatchObject({
        type: 'message.completed',
        sessionId: 'api-thread',
        payload: { content: 'Часть ответа' },
      })
      expect(
        streamEvents.every(
          (event) =>
            event.agentId === agentId && event.providerId === undefined,
        ),
      ).toBe(true)

      const wsEvents = await activity
      expect(
        wsEvents
          .filter((event) => event.type === 'MESSAGE_COMPLETED')
          .map((event) => event.sessionId),
      ).toEqual(['api-thread', 'api-thread'])
      expect(
        wsEvents
          .filter((event) => event.type === 'SESSION_CHANGED')
          .map((event) => event.sessionId),
      ).toEqual(['api-thread', 'api-thread'])
      expect(wsEvents.some((event) => event.type === 'TURN_STARTED')).toBe(true)
      expect(wsEvents.some((event) => event.type === 'ITEM_DELTA')).toBe(true)
      expect(wsEvents.some((event) => event.type === 'TOKEN_USAGE')).toBe(true)

      const tasks = await queryGraphql<{
        readonly agentTasks: readonly unknown[]
      }>(endpoint, '{ agentTasks { id } }')

      expect(tasks.agentTasks).toEqual([])
    } finally {
      await wsClient.dispose()
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('создаёт, повторяет и продолжает задачу через единый контракт', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-api-'))
    const binary = await createFakeCodex(root)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    const agentId = await createTestAgent(endpoint)

    try {
      const providers = await queryGraphql<{
        readonly agentProviders: ReadonlyArray<{
          readonly id: string
          readonly available: boolean
        }>
      }>(endpoint, '{ agentProviders { id available } }')

      expect(providers.agentProviders).toContainEqual({
        id: agentId,
        available: true,
      })
      expect(providers.agentProviders).toContainEqual({
        id: 'openrouter',
        available: false,
      })

      const createMutation = `mutation($request: String!, $prompt: String!, $agentId: String!) {
        createAgentTask(clientRequestId: $request, agentId: $agentId, prompt: $prompt) {
          id status
        }
      }`

      const created = await queryGraphql<{
        readonly createAgentTask: TaskView
      }>(endpoint, createMutation, {
        request: 'api-create',
        prompt: 'OK',
        agentId,
      })

      const completed = await waitForTaskStatus(
        endpoint,
        created.createAgentTask.id,
        'SUCCEEDED',
      )

      expect(completed.result).toBe('API ответ')

      const duplicate = await queryGraphql<{
        readonly createAgentTask: TaskView
      }>(endpoint, createMutation, {
        request: 'api-create',
        prompt: 'OK',
        agentId,
      })

      expect(duplicate.createAgentTask.id).toBe(completed.id)

      const continued = await queryGraphql<{
        readonly continueAgentTask: TaskView
      }>(
        endpoint,
        `mutation($id: String!, $request: String!) {
          continueAgentTask(clientRequestId: $request, taskId: $id, prompt: "Ещё") { id status }
        }`,
        { id: completed.id, request: 'api-continue' },
      )

      expect(continued.continueAgentTask.id).toBe(completed.id)
      await waitForTaskStatus(endpoint, completed.id, 'SUCCEEDED')

      const events = await queryGraphql<{
        readonly agentTaskEvents: ReadonlyArray<{
          readonly sequence: number
          readonly type: string
        }>
      }>(
        endpoint,
        `query($id: String!) {
          agentTaskEvents(taskId: $id, afterSequence: 0, limit: 100) { sequence type }
        }`,
        { id: completed.id },
      )

      expect(events.agentTaskEvents.length).toBeGreaterThan(3)
      expect(events.agentTaskEvents.map((event) => event.sequence)).toEqual(
        [...events.agentTaskEvents]
          .map((event) => event.sequence)
          .sort((left, right) => left - right),
      )

      const firstSequence = events.agentTaskEvents[0]?.sequence
      expect(firstSequence).toBeDefined()
      const subscribedSequence = new Promise<number>((resolve, reject) => {
        const client = createClient({
          url: server.websocketUrl,
          retryAttempts: 0,
        })

        const dispose = client.subscribe<{
          agentTaskEvents: { sequence: number }
        }>(
          {
            query: `subscription($id: String!, $after: Int!) {
              agentTaskEvents(taskId: $id, afterSequence: $after) { sequence }
            }`,
            variables: { id: completed.id, after: firstSequence ?? 0 },
          },
          {
            next: (message) => {
              const sequence = message.data?.agentTaskEvents.sequence
              if (sequence !== undefined) {
                void dispose()
                void client.dispose()
                resolve(sequence)
              }
            },
            error: reject,
            complete: () => undefined,
          },
        )
      })

      await expect(subscribedSequence).resolves.toBe((firstSequence ?? 0) + 1)
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('отдаёт фронту assistant.delta до завершения задачи Codex', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-stream-'))
    const binary = await createFakeCodex(root)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    const agentId = await createTestAgent(endpoint)

    try {
      const created = await queryGraphql<{
        readonly createAgentTask: TaskView
      }>(
        endpoint,
        `mutation {
          createAgentTask(clientRequestId: "stream-create", agentId: "${agentId}", prompt: "STREAM") { id status }
        }`,
      )

      const taskId = created.createAgentTask.id
      const streamedDelta = new Promise<{
        readonly text: string
        readonly status: string
      }>((resolve, reject) => {
        const client = createClient({
          url: server.websocketUrl,
          retryAttempts: 0,
        })

        let disposed = false
        const dispose = client.subscribe<{
          agentTaskEvents: { type: string; payload: { text?: string } }
        }>(
          {
            query: `subscription($id: String!, $after: Int!) {
              agentTaskEvents(taskId: $id, afterSequence: $after) {
                type
                payload
              }
            }`,
            variables: { id: taskId, after: 0 },
          },
          {
            next: (message) => {
              const event = message.data?.agentTaskEvents
              if (disposed || event?.type !== 'assistant.delta') {
                return
              }
              disposed = true
              void queryGraphql<{
                readonly agentTask: TaskView | null
              }>(
                endpoint,
                'query($id: String!) { agentTask(id: $id) { id status result } }',
                { id: taskId },
              )
                .then((data) => {
                  resolve({
                    text: event.payload.text ?? '',
                    status: data.agentTask?.status ?? 'missing',
                  })
                })
                .catch(reject)
                .finally(() => {
                  void dispose()
                  void client.dispose()
                })
            },
            error: reject,
            complete: () => undefined,
          },
        )
      })

      await expect(streamedDelta).resolves.toEqual({
        text: 'Часть ',
        status: 'RUNNING',
      })
      await expect(
        waitForTaskStatus(endpoint, taskId, 'SUCCEEDED'),
      ).resolves.toMatchObject({
        result: 'Часть ответа',
      })
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('передаёт отмену активному процессу через runtime', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-cancel-'))
    const binary = await createFakeCodex(root)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    const agentId = await createTestAgent(endpoint)

    try {
      const created = await queryGraphql<{
        readonly createAgentTask: TaskView
      }>(
        endpoint,
        `mutation {
          createAgentTask(clientRequestId: "cancel-create", agentId: "${agentId}", prompt: "CANCEL") { id status }
        }`,
      )

      await waitForTaskStatus(endpoint, created.createAgentTask.id, 'RUNNING')
      const cancelled = await queryGraphql<{
        readonly cancelAgentTask: TaskView
      }>(
        endpoint,
        `mutation($id: String!) {
          cancelAgentTask(clientRequestId: "cancel-command", taskId: $id) { id status }
        }`,
        { id: created.createAgentTask.id },
      )

      expect(cancelled.cancelAgentTask.status).toBe('CANCELLED')
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('не отменяет прямой вызов при обрыве SSE и отдаёт пропущенный хвост', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-disconnect-'))
    const binary = await createFakeCodex(root)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    const agentId = await createTestAgent(endpoint)

    try {
      const controller = new AbortController()
      const response = await fetch(`${server.url}/agents/stream`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          agentId,
          message: 'STREAM',
          clientRequestId: 'drop-invocation',
        }),
        signal: controller.signal,
      })

      expect(response.status).toBe(200)
      const reader = response.body?.getReader()
      expect(reader).toBeDefined()
      const decoder = new TextDecoder()
      let received = ''
      while (!received.includes('data: ') && reader !== undefined) {
        const chunk = await reader.read()
        if (chunk.done) {
          break
        }
        received += decoder.decode(chunk.value, { stream: true })
      }
      const firstEvent = parseSseEvents(received)[0]
      expect(firstEvent?.type).toBe('message.accepted')
      expect(firstEvent?.agentId).toBe(agentId)
      expect(firstEvent?.providerId).toBeUndefined()
      const lastSeenSequence = firstEvent?.sequence ?? 0

      controller.abort()
      await reader?.cancel().catch(() => undefined)

      const completed = await waitForInvocationStatus(
        endpoint,
        'drop-invocation',
        'SUCCEEDED',
      )

      expect(completed.result).toBe('Часть ответа')

      const resumed = await fetch(
        `${server.url}/agents/invocations/drop-invocation/stream?afterSequence=${lastSeenSequence}`,
      )

      expect(resumed.status).toBe(200)
      const tail = parseSseEvents(await resumed.text())

      expect(tail.length).toBeGreaterThan(0)
      expect(tail.every((event) => event.sequence > lastSeenSequence)).toBe(
        true,
      )
      expect(tail.at(-1)).toMatchObject({
        type: 'message.completed',
        payload: { content: 'Часть ответа' },
      })
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('догружает таск-менеджеру пропущенные события agentActivity по afterSequence', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-replay-'))
    const binary = await createFakeCodex(root)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    const agentId = await createTestAgent(endpoint)

    let wsClient: ReturnType<typeof createClient> | undefined

    try {
      const response = await fetch(`${server.url}/agents/stream`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          agentId,
          message: 'API',
          clientRequestId: 'replay-invocation',
        }),
      })

      const streamEvents = parseSseEvents(await response.text())
      const skippedSequence = streamEvents[0]?.sequence ?? 0

      wsClient = createClient({
        url: server.websocketUrl,
        lazy: false,
        retryAttempts: 0,
      })
      const connectedClient = wsClient
      await new Promise<void>((resolve) => {
        connectedClient.on('connected', () => resolve())
      })

      const replayed = await new Promise<
        ReadonlyArray<{ readonly sequence: number; readonly type: string }>
      >((resolve, reject) => {
        const events: Array<{
          readonly sequence: number
          readonly type: string
        }> = []

        const dispose = connectedClient.subscribe<{
          readonly agentActivity: {
            readonly sequence: number
            readonly type: string
          }
        }>(
          {
            query: `subscription($after: Int!, $agentId: String!) {
              agentActivity(afterSequence: $after, agentId: $agentId) {
                sequence
                type
              }
            }`,
            variables: { after: skippedSequence, agentId },
          },
          {
            next: (message) => {
              const event = message.data?.agentActivity
              if (event === undefined) {
                return
              }
              events.push(event)
              if (event.type === 'MESSAGE_COMPLETED') {
                dispose()
                resolve(events)
              }
            },
            error: reject,
            complete: () => undefined,
          },
        )
      })

      expect(replayed.length).toBeGreaterThan(0)
      expect(replayed.every((event) => event.sequence > skippedSequence)).toBe(
        true,
      )
      expect(replayed.at(-1)?.type).toBe('MESSAGE_COMPLETED')
    } finally {
      await wsClient?.dispose()
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('отменяет прямой вызов отдельной GraphQL-командой', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-message-cancel-'))
    const binary = await createFakeCodex(root)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    const agentId = await createTestAgent(endpoint)

    try {
      const response = await fetch(`${server.url}/agents/stream`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          agentId,
          message: 'CANCEL',
          clientRequestId: 'cancel-invocation',
        }),
      })

      const reader = response.body?.getReader()
      expect(reader).toBeDefined()
      const decoder = new TextDecoder()
      let received = ''
      while (!received.includes('data: ') && reader !== undefined) {
        const chunk = await reader.read()
        if (chunk.done) {
          break
        }
        received += decoder.decode(chunk.value, { stream: true })
      }

      const running = await waitForInvocationStatus(
        endpoint,
        'cancel-invocation',
        'RUNNING',
      )

      expect(running.id).toBe('cancel-invocation')

      const cancelled = await queryGraphql<{
        readonly cancelAgentMessage: MessageInvocationView
      }>(
        endpoint,
        `mutation {
          cancelAgentMessage(invocationId: "cancel-invocation") {
            id
            status
          }
        }`,
      )

      expect(cancelled.cancelAgentMessage.status).toBe('CANCELLED')

      while (reader !== undefined) {
        const chunk = await reader.read()
        if (chunk.done) {
          break
        }
        received += decoder.decode(chunk.value, { stream: true })
      }
      received += decoder.decode()
      const events = parseSseEvents(received)

      expect(events.at(-1)).toMatchObject({
        type: 'message.failed',
        payload: { code: 'cancelled' },
      })
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('повторяет прямой вызов по clientRequestId идемпотентно', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-idempotent-'))
    const binary = await createFakeCodex(root)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    const agentId = await createTestAgent(endpoint)
    const mutation = `mutation($request: String!, $message: String!, $agentId: String!) {
      sendAgentMessage(
        clientRequestId: $request
        agentId: $agentId
        message: $message
      ) { content invocationId }
    }`

    try {
      const [first, second] = await Promise.all([
        queryGraphql<{
          readonly sendAgentMessage: {
            readonly content: string
            readonly invocationId: string
          }
        }>(endpoint, mutation, {
          request: 'repeat-message',
          message: 'STREAM',
          agentId,
        }),
        queryGraphql<{
          readonly sendAgentMessage: {
            readonly content: string
            readonly invocationId: string
          }
        }>(endpoint, mutation, {
          request: 'repeat-message',
          message: 'STREAM',
          agentId,
        }),
      ])

      expect(first.sendAgentMessage).toEqual(second.sendAgentMessage)
      expect(first.sendAgentMessage).toEqual({
        content: 'Часть ответа',
        invocationId: 'repeat-message',
      })

      await expect(
        queryGraphql(endpoint, mutation, {
          request: 'repeat-message',
          message: 'Другое сообщение',
          agentId,
        }),
      ).rejects.toThrow('clientRequestId уже использован')
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('берёт окно внешнего провайдера из каталога и не показывает 258400', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-catalog-'))
    const binary = await createFakeCodex(root)
    const catalog = await startModelCatalog(100_000)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`

    try {
      const configuration = await queryGraphql<{
        readonly createAgentConfig: { readonly id: string }
      }>(
        endpoint,
        `mutation($configText: String!) {
          createAgentConfig(
            name: "Внешний провайдер"
            folder: ".codex"
            configText: $configText
          ) { id }
        }`,
        {
          configText: [
            'model = "local-model"',
            'model_provider = "local"',
            '',
            '[model_providers.local]',
            'name = "Local"',
            `base_url = "${catalog.baseUrl}"`,
            'wire_api = "responses"',
          ].join('\n'),
        },
      )

      const agent = await queryGraphql<{
        readonly createAgent: { readonly id: string }
      }>(
        endpoint,
        `mutation($configId: String!) {
          createAgent(name: "Агент каталога", configId: $configId) { id }
        }`,
        { configId: configuration.createAgentConfig.id },
      )

      const response = await fetch(`${server.url}/agents/stream`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          agentId: agent.createAgent.id,
          message: 'EXTERNAL',
        }),
      })

      expect(response.status).toBe(200)
      const events = parseSseEvents(await response.text())
      const tokenEvent = events.find((event) => event.type === 'token.usage')

      expect(tokenEvent?.payload).toMatchObject({
        context: { tokens: 27600, window: 95_000, estimated: false },
      })
    } finally {
      await server.close()
      await catalog.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('объявляет значение TOKEN_USAGE в enum AgentActivityType', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-enum-'))
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      rootDirectory: root,
      database: createInMemoryDatabase(),
    })

    try {
      const data = await queryGraphql<{
        readonly __type: {
          readonly enumValues: ReadonlyArray<{ readonly name: string }>
        } | null
      }>(
        `${server.url}/api/graphql`,
        '{ __type(name: "AgentActivityType") { enumValues { name } } }',
      )

      expect(data.__type?.enumValues.map((value) => value.name)).toContain(
        'TOKEN_USAGE',
      )
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('доставляет token.usage задачи в agentActivity без дубля через task.event', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-task-tokens-'))
    const binary = await createFakeCodex(root)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    const agentId = await createTestAgent(endpoint)
    const wsClient = createClient({
      url: server.websocketUrl,
      retryAttempts: 0,
    })

    interface ActivityEvent {
      readonly sequence: number
      readonly type: string
      readonly source: string
      readonly agentId: string | null
      readonly taskId: string | null
      readonly turnId: string | null
      readonly payload: Record<string, unknown>
    }

    try {
      const connected = new Promise<void>((resolve) => {
        wsClient.on('connected', () => resolve())
      })

      const events: ActivityEvent[] = []
      const dispose = wsClient.subscribe<{
        readonly agentActivity: ActivityEvent
      }>(
        {
          query: `subscription {
            agentActivity {
              sequence
              type
              source
              agentId
              taskId
              turnId
              payload
            }
          }`,
        },
        {
          next: (message) => {
            const event = message.data?.agentActivity
            if (event !== undefined) {
              events.push(event)
            }
          },
          error: () => undefined,
          complete: () => undefined,
        },
      )

      await connected

      const created = await queryGraphql<{
        readonly createAgentTask: TaskView
      }>(
        endpoint,
        `mutation {
          createAgentTask(clientRequestId: "task-tokens", agentId: "${agentId}", prompt: "STREAM") { id status }
        }`,
      )

      const taskId = created.createAgentTask.id

      await expect(
        waitForTaskStatus(endpoint, taskId, 'SUCCEEDED'),
      ).resolves.toMatchObject({ result: 'Часть ответа' })
      await new Promise((resolve) => setTimeout(resolve, 50))
      dispose()

      const tokenEvents = events.filter((event) => event.type === 'TOKEN_USAGE')
      expect(tokenEvents).toHaveLength(1)
      expect(tokenEvents[0]).toMatchObject({
        source: 'TASK',
        agentId,
        taskId,
        payload: {
          turn: {
            inputTokens: 27600,
            cachedInputTokens: 26500,
            outputTokens: 296,
            totalTokens: 27896,
          },
          context: { tokens: 27600, window: 122000, estimated: false },
        },
      })
      expect(tokenEvents[0]?.turnId).toBeTruthy()
      expect(
        events.some(
          (event) =>
            event.type === 'TASK_EVENT' &&
            event.payload.eventType === 'token.usage',
        ),
      ).toBe(false)

      const taskEvents = await queryGraphql<{
        readonly agentTaskEvents: ReadonlyArray<{ readonly type: string }>
      }>(
        endpoint,
        `query($id: String!) {
          agentTaskEvents(taskId: $id, afterSequence: 0, limit: 200) { type }
        }`,
        { id: taskId },
      )

      expect(
        taskEvents.agentTaskEvents.some(
          (event) => event.type === 'TOKEN_USAGE',
        ),
      ).toBe(false)
    } finally {
      await wsClient.dispose()
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('поднимает API задач с пустым runtime при повреждённом файле состояния', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-state-'))
    const dataDir = join(root, 'data')
    const binary = await createFakeCodex(root)
    await mkdir(join(dataDir, 'agents'), { recursive: true })
    await writeFile(join(dataDir, 'agents', 'state.json'), '{broken', 'utf8')
    const errorLog = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)

    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir,
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    try {
      const data = await queryGraphql<{
        readonly agentTasks: readonly unknown[]
      }>(`${server.url}/api/graphql`, '{ agentTasks { id } }')

      expect(data.agentTasks).toEqual([])
      expect(errorLog).toHaveBeenCalled()
    } finally {
      errorLog.mockRestore()
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })
  it('sendAgentMessage и createAgentTask адресуются по agentId: без него — основной агент, чужой и внешний провайдер — not_found', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-address-'))
    const binary = await createFakeCodex(root)
    const database = createInMemoryDatabase()
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database,
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    const firstAgentId = await createTestAgent(endpoint)
    const primaryAgentId = await createAgentOnConfig(endpoint, 'Основной агент')
    const otherAgentId = await createAgentOnConfig(endpoint, 'Второй агент')

    // Основной — с самой ранней датой создания, независимо от порядка вставки.
    await database('agents')
      .where({ id: primaryAgentId })
      .update({ createdAt: '2026-12-26T00:00:00.000Z' })
    await database('agents')
      .where({ id: otherAgentId })
      .update({ createdAt: '2026-12-27T00:00:00.000Z' })
    await database('agents')
      .where({ id: firstAgentId })
      .update({ createdAt: '2026-12-27T12:00:00.000Z' })

    try {
      const defaultMessage = await queryGraphql<{
        readonly sendAgentMessage: {
          readonly agentId: string
          readonly content: string
        }
      }>(
        endpoint,
        `mutation {
          sendAgentMessage(message: "API") { content agentId }
        }`,
      )

      expect(defaultMessage.sendAgentMessage).toEqual({
        content: 'API ответ',
        agentId: primaryAgentId,
      })

      const explicitMessage = await queryGraphql<{
        readonly sendAgentMessage: {
          readonly agentId: string
          readonly content: string
        }
      }>(
        endpoint,
        `mutation($agentId: String!) {
          sendAgentMessage(agentId: $agentId, message: "API") {
            content
            agentId
          }
        }`,
        { agentId: otherAgentId },
      )

      expect(explicitMessage.sendAgentMessage).toEqual({
        content: 'API ответ',
        agentId: otherAgentId,
      })

      const missingMessage = await requestGraphql<unknown>(
        endpoint,
        `mutation {
          sendAgentMessage(agentId: "no-such-agent", message: "API") {
            content
          }
        }`,
      )

      expect(missingMessage.errors?.[0]).toMatchObject({
        message: 'Агент no-such-agent не найден',
        extensions: { code: 'not_found' },
      })

      const externalMessage = await requestGraphql<unknown>(
        endpoint,
        `mutation {
          sendAgentMessage(agentId: "openrouter", message: "API") {
            content
          }
        }`,
      )

      expect(externalMessage.errors?.[0]).toMatchObject({
        message: 'Агент openrouter не найден',
        extensions: { code: 'not_found' },
      })

      const defaultTask = await queryGraphql<{
        readonly createAgentTask: {
          readonly id: string
          readonly agentId: string
        }
      }>(
        endpoint,
        `mutation {
          createAgentTask(clientRequestId: "address-default", prompt: "API") {
            id
            agentId
          }
        }`,
      )

      expect(defaultTask.createAgentTask.agentId).toBe(primaryAgentId)

      const explicitTask = await queryGraphql<{
        readonly createAgentTask: {
          readonly id: string
          readonly agentId: string
        }
      }>(
        endpoint,
        `mutation($agentId: String!) {
          createAgentTask(
            clientRequestId: "address-explicit"
            agentId: $agentId
            prompt: "API"
          ) { id agentId }
        }`,
        { agentId: otherAgentId },
      )

      expect(explicitTask.createAgentTask.agentId).toBe(otherAgentId)

      const missingTask = await requestGraphql<unknown>(
        endpoint,
        `mutation {
          createAgentTask(
            clientRequestId: "address-missing"
            agentId: "no-such-agent"
            prompt: "API"
          ) { id }
        }`,
      )

      expect(missingTask.errors?.[0]).toMatchObject({
        message: 'Агент no-such-agent не найден',
        extensions: { code: 'not_found' },
      })

      const externalTask = await requestGraphql<unknown>(
        endpoint,
        `mutation {
          createAgentTask(
            clientRequestId: "address-external"
            agentId: "openrouter"
            prompt: "API"
          ) { id }
        }`,
      )

      expect(externalTask.errors?.[0]).toMatchObject({
        message: 'Агент openrouter не найден',
        extensions: { code: 'not_found' },
      })

      const primaryTasks = await queryGraphql<{
        readonly agentTasks: ReadonlyArray<{ readonly id: string }>
      }>(
        endpoint,
        `query($agentId: String!) {
          agentTasks(agentId: $agentId) { id }
        }`,
        { agentId: primaryAgentId },
      )

      expect(primaryTasks.agentTasks.map((task) => task.id)).toContain(
        defaultTask.createAgentTask.id,
      )
      expect(primaryTasks.agentTasks.map((task) => task.id)).not.toContain(
        explicitTask.createAgentTask.id,
      )

      const otherTasks = await queryGraphql<{
        readonly agentTasks: ReadonlyArray<{ readonly id: string }>
      }>(
        endpoint,
        `query($agentId: String!) {
          agentTasks(agentId: $agentId) { id }
        }`,
        { agentId: otherAgentId },
      )

      expect(otherTasks.agentTasks.map((task) => task.id)).toEqual([
        explicitTask.createAgentTask.id,
      ])

      const externalTasks = await requestGraphql<unknown>(
        endpoint,
        `{ agentTasks(agentId: "openrouter") { id } }`,
      )

      expect(externalTasks.errors?.[0]).toMatchObject({
        message: 'Агент openrouter не найден',
        extensions: { code: 'not_found' },
      })

      const streamWithoutAgent = await fetch(`${server.url}/agents/stream`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message: 'API' }),
      })

      expect(streamWithoutAgent.status).toBe(400)
      expect(await streamWithoutAgent.json()).toMatchObject({
        error: expect.stringContaining('Ожидаются agentId'),
      })

      const streamWithProviderId = await fetch(`${server.url}/agents/stream`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ providerId: primaryAgentId, message: 'API' }),
      })

      expect(streamWithProviderId.status).toBe(400)

      const streamUnknownAgent = await fetch(`${server.url}/agents/stream`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ agentId: 'no-such-agent', message: 'API' }),
      })

      expect(streamUnknownAgent.status).toBe(404)
      expect(await streamUnknownAgent.json()).toMatchObject({
        error: 'Агент no-such-agent не найден',
      })

      const streamExternalAgent = await fetch(`${server.url}/agents/stream`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ agentId: 'openrouter', message: 'API' }),
      })

      expect(streamExternalAgent.status).toBe(404)
      expect(await streamExternalAgent.json()).toMatchObject({
        error: 'Агент openrouter не найден',
      })
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('без агентов sendAgentMessage и createAgentTask возвращают понятный not_found', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-empty-'))
    const binary = await createFakeCodex(root)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    try {
      const message = await requestGraphql<unknown>(
        endpoint,
        `mutation { sendAgentMessage(message: "API") { content } }`,
      )

      expect(message.errors?.[0]).toMatchObject({
        message: 'Не найдено ни одного агента: сначала создайте агента',
        extensions: { code: 'not_found' },
      })

      const task = await requestGraphql<unknown>(
        endpoint,
        `mutation {
          createAgentTask(clientRequestId: "no-agents", prompt: "API") { id }
        }`,
      )

      expect(task.errors?.[0]).toMatchObject({
        message: 'Не найдено ни одного агента: сначала создайте агента',
        extensions: { code: 'not_found' },
      })
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('agentDialogs отдаёт диалоги агента по originator, сортирует по переданному sort и ограничивает limit', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-dialogs-'))
    const binary = await createFakeCodex(root)
    const server = await createCoreServer({
      port: 0,
      pluginsRoot: root,
      watchPlugins: false,
      dataDir: join(root, 'data'),
      rootDirectory: root,
      database: createInMemoryDatabase(),
      codex: { binary },
    })

    const endpoint = `${server.url}/api/graphql`
    try {
      const firstAgentId = await createTestAgent(endpoint)
      const secondAgentId = await createAgentOnConfig(endpoint, 'Без диалогов')

      await writeCodexStateThreads(join(root, '.codex'), [
        {
          id: 'dialog-old',
          name: 'Старый диалог',
          preview: 'первый',
          createdAt: 1_766_800_000,
          updatedAt: 1_766_800_100,
          tokensUsed: 500,
          originator: `local-ai-core:${firstAgentId}`,
        },
        {
          id: 'dialog-new',
          name: 'Новый диалог',
          preview: 'второй',
          createdAt: 1_766_800_200,
          updatedAt: 1_766_800_300,
          tokensUsed: 100,
          originator: `local-ai-core:${firstAgentId}`,
        },
        {
          id: 'dialog-foreign',
          name: 'Чужой диалог',
          preview: 'чужой',
          createdAt: 1_766_800_000,
          updatedAt: 1_766_800_400,
          tokensUsed: 999,
          originator: 'local-ai-core:another-agent',
        },
        {
          id: 'dialog-sub',
          name: 'Субагент',
          preview: 'подзадача',
          createdAt: 1_766_800_000,
          updatedAt: 1_766_800_500,
          tokensUsed: 777,
          originator: `local-ai-core:${firstAgentId}`,
          parentThreadId: 'dialog-old',
        },
      ])

      interface DialogsView {
        readonly agentDialogs: ReadonlyArray<{
          readonly id: string
          readonly agentId: string
          readonly title: string | null
          readonly preview: string
          readonly createdAt: string
          readonly updatedAt: string
          readonly tokensUsed: number
        }>
      }

      const dialogsQuery = `query($agentId: String!, $field: AgentDialogSortField!, $direction: AgentDialogSortDirection!) {
        agentDialogs(
          agentId: $agentId
          sort: { field: $field, direction: $direction }
        ) {
          id
          agentId
          title
          preview
          createdAt
          updatedAt
          tokensUsed
        }
      }`

      const dialogs = await queryGraphql<DialogsView>(endpoint, dialogsQuery, {
        agentId: firstAgentId,
        field: 'UPDATED_AT',
        direction: 'DESC',
      })

      expect(dialogs.agentDialogs.map((dialog) => dialog.id)).toEqual([
        'dialog-new',
        'dialog-old',
      ])
      expect(dialogs.agentDialogs[0]).toEqual({
        id: 'dialog-new',
        agentId: firstAgentId,
        title: 'Новый диалог',
        preview: 'второй',
        createdAt: new Date(1_766_800_200_000).toISOString(),
        updatedAt: new Date(1_766_800_300_000).toISOString(),
        tokensUsed: 100,
      })

      const sortedIds = async (
        field: string,
        direction: string,
      ): Promise<readonly string[]> => {
        const data = await queryGraphql<DialogsView>(endpoint, dialogsQuery, {
          agentId: firstAgentId,
          field,
          direction,
        })

        return data.agentDialogs.map((dialog) => dialog.id)
      }

      expect(await sortedIds('UPDATED_AT', 'ASC')).toEqual([
        'dialog-old',
        'dialog-new',
      ])
      expect(await sortedIds('CREATED_AT', 'DESC')).toEqual([
        'dialog-new',
        'dialog-old',
      ])
      expect(await sortedIds('CREATED_AT', 'ASC')).toEqual([
        'dialog-old',
        'dialog-new',
      ])
      expect(await sortedIds('TOKENS_USED', 'DESC')).toEqual([
        'dialog-old',
        'dialog-new',
      ])
      expect(await sortedIds('TOKENS_USED', 'ASC')).toEqual([
        'dialog-new',
        'dialog-old',
      ])
      expect(await sortedIds('TITLE', 'ASC')).toEqual([
        'dialog-new',
        'dialog-old',
      ])
      expect(await sortedIds('TITLE', 'DESC')).toEqual([
        'dialog-old',
        'dialog-new',
      ])

      const limited = await queryGraphql<{
        readonly agentDialogs: ReadonlyArray<{ readonly id: string }>
      }>(
        endpoint,
        `query($agentId: String!) {
          agentDialogs(
            agentId: $agentId
            sort: { field: TOKENS_USED, direction: ASC }
            limit: 1
          ) { id }
        }`,
        { agentId: firstAgentId },
      )

      expect(limited.agentDialogs.map((dialog) => dialog.id)).toEqual([
        'dialog-new',
      ])

      const withoutSort = await requestGraphql<unknown>(
        endpoint,
        `query($agentId: String!) { agentDialogs(agentId: $agentId) { id } }`,
        { agentId: firstAgentId },
      )

      expect(withoutSort.errors?.[0]?.message).toContain('sort')

      const empty = await queryGraphql<{
        readonly agentDialogs: ReadonlyArray<{ readonly id: string }>
      }>(
        endpoint,
        `query($agentId: String!) {
          agentDialogs(
            agentId: $agentId
            sort: { field: UPDATED_AT, direction: DESC }
          ) { id }
        }`,
        { agentId: secondAgentId },
      )

      expect(empty.agentDialogs).toEqual([])

      const missing = await requestGraphql<unknown>(
        endpoint,
        `{
          agentDialogs(
            agentId: "no-such-agent"
            sort: { field: UPDATED_AT, direction: DESC }
          ) { id }
        }`,
      )

      expect(missing.errors?.[0]).toMatchObject({
        message: 'Агент no-such-agent не найден',
        extensions: { code: 'not_found' },
      })
    } finally {
      await server.close()
      await rm(root, { recursive: true, force: true })
    }
  })
})

it('agentDialogs без agentId отдаёт ленту тредов всех агентов и страницу offset/limit', async () => {
  const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-dialogs-feed-'))
  const binary = await createFakeCodex(root)
  const server = await createCoreServer({
    port: 0,
    pluginsRoot: root,
    watchPlugins: false,
    dataDir: join(root, 'data'),
    rootDirectory: root,
    database: createInMemoryDatabase(),
    codex: { binary },
  })

  const endpoint = `${server.url}/api/graphql`
  try {
    const firstAgentId = await createTestAgent(endpoint)
    const secondAgentId = await createAgentOnConfig(endpoint, 'Второй агент')

    await writeCodexStateThreads(join(root, '.codex'), [
      {
        id: 'first-old',
        name: 'Первый старый',
        preview: 'первый',
        createdAt: 1_766_800_000,
        updatedAt: 1_766_800_100,
        tokensUsed: 500,
        originator: `local-ai-core:${firstAgentId}`,
      },
      {
        id: 'first-new',
        name: 'Первый новый',
        preview: 'второй',
        createdAt: 1_766_800_000,
        updatedAt: 1_766_800_300,
        tokensUsed: 100,
        originator: `local-ai-core:${firstAgentId}`,
      },
      {
        id: 'second-only',
        name: 'Второго агента',
        preview: 'третий',
        createdAt: 1_766_800_000,
        updatedAt: 1_766_800_200,
        tokensUsed: 900,
        originator: `local-ai-core:${secondAgentId}`,
      },
      {
        id: 'foreign',
        name: 'Чужой',
        preview: 'чужой',
        createdAt: 1_766_800_000,
        updatedAt: 1_766_800_400,
        tokensUsed: 999,
        originator: 'local-ai-core:another-agent',
      },
      {
        id: 'sub',
        name: 'Субагент',
        preview: 'подзадача',
        createdAt: 1_766_800_000,
        updatedAt: 1_766_800_500,
        tokensUsed: 777,
        originator: `local-ai-core:${firstAgentId}`,
        parentThreadId: 'first-old',
      },
    ])

    interface FeedView {
      readonly agentDialogs: ReadonlyArray<{
        readonly id: string
        readonly agentId: string
      }>
    }

    const feedQuery = `query($offset: Int, $limit: Int, $agentId: String) {
      agentDialogs(
        agentId: $agentId
        sort: { field: UPDATED_AT, direction: DESC }
        offset: $offset
        limit: $limit
      ) { id agentId }
    }`

    const feed = await queryGraphql<FeedView>(endpoint, feedQuery, {})

    expect(feed.agentDialogs).toEqual([
      { id: 'first-new', agentId: firstAgentId },
      { id: 'second-only', agentId: secondAgentId },
      { id: 'first-old', agentId: firstAgentId },
    ])

    const filtered = await queryGraphql<FeedView>(endpoint, feedQuery, {
      agentId: secondAgentId,
    })

    expect(filtered.agentDialogs).toEqual([
      { id: 'second-only', agentId: secondAgentId },
    ])

    const page = await queryGraphql<FeedView>(endpoint, feedQuery, {
      offset: 1,
      limit: 1,
    })

    expect(page.agentDialogs).toEqual([
      { id: 'second-only', agentId: secondAgentId },
    ])

    const beyond = await queryGraphql<FeedView>(endpoint, feedQuery, {
      offset: 10,
      limit: 5,
    })

    expect(beyond.agentDialogs).toEqual([])

    const negativeOffset = await queryGraphql<FeedView>(endpoint, feedQuery, {
      offset: -5,
      limit: 1,
    })

    expect(negativeOffset.agentDialogs).toEqual([
      { id: 'first-new', agentId: firstAgentId },
    ])

    const withoutSort = await requestGraphql<unknown>(
      endpoint,
      '{ agentDialogs { id } }',
    )

    expect(withoutSort.errors?.[0]?.message).toContain('sort')
  } finally {
    await server.close()
    await rm(root, { recursive: true, force: true })
  }
})

it('agentDialog отдаёт историю треда агента и последние сообщения по limit', async () => {
  const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-dialog-'))
  const binary = await createFakeCodex(root)
  const server = await createCoreServer({
    port: 0,
    pluginsRoot: root,
    watchPlugins: false,
    dataDir: join(root, 'data'),
    rootDirectory: root,
    database: createInMemoryDatabase(),
    codex: { binary },
  })

  const endpoint = `${server.url}/api/graphql`
  try {
    const agentId = await createTestAgent(endpoint)

    await writeFile(
      join(root, 'thread-history.json'),
      JSON.stringify({
        'dialog-new': {
          id: 'dialog-new',
          name: 'Новый диалог',
          preview: 'Привет',
          createdAt: 1_766_800_000,
          updatedAt: 1_766_800_300,
          originator: `local-ai-core:${agentId}`,
          parentThreadId: null,
          turns: [
            {
              id: 'turn-1',
              startedAt: 1_766_800_100,
              completedAt: 1_766_800_200,
              items: [
                {
                  id: 'u1',
                  type: 'userMessage',
                  content: [{ type: 'text', text: 'Привет' }],
                  startedAtMs: 1_766_800_100_000,
                },
                { id: 'r1', type: 'reasoning', summary: ['думаю'] },
                {
                  id: 'a1',
                  type: 'agentMessage',
                  text: 'Здравствуйте',
                  startedAtMs: 1_766_800_200_000,
                },
              ],
            },
            {
              id: 'turn-2',
              startedAt: 1_766_800_250,
              items: [
                {
                  id: 'u2',
                  type: 'userMessage',
                  content: [{ type: 'text', text: 'Как дела?' }],
                },
                { id: 'a2', type: 'agentMessage', text: 'Отлично' },
              ],
            },
          ],
        },
      }),
      'utf8',
    )

    const dialog = await queryGraphql<{
      readonly agentDialog: {
        readonly id: string
        readonly agentId: string
        readonly title: string | null
        readonly createdAt: string
        readonly updatedAt: string
        readonly messages: ReadonlyArray<{
          readonly role: string
          readonly text: string
          readonly createdAt: string
        }>
      }
    }>(
      endpoint,
      `query($agentId: String!, $dialogId: String!) {
          agentDialog(agentId: $agentId, dialogId: $dialogId) {
            id
            agentId
            title
            createdAt
            updatedAt
            warning
            messages { role text createdAt }
          }
        }`,
      { agentId, dialogId: 'dialog-new' },
    )

    expect(dialog.agentDialog).toEqual({
      id: 'dialog-new',
      agentId,
      title: 'Новый диалог',
      createdAt: new Date(1_766_800_000_000).toISOString(),
      updatedAt: new Date(1_766_800_300_000).toISOString(),
      warning: null,
      messages: [
        {
          role: 'user',
          text: 'Привет',
          createdAt: new Date(1_766_800_100_000).toISOString(),
        },
        {
          role: 'assistant',
          text: 'Здравствуйте',
          createdAt: new Date(1_766_800_200_000).toISOString(),
        },
        {
          role: 'user',
          text: 'Как дела?',
          createdAt: new Date(1_766_800_250_000).toISOString(),
        },
        {
          role: 'assistant',
          text: 'Отлично',
          createdAt: new Date(1_766_800_250_000).toISOString(),
        },
      ],
    })

    const limited = await queryGraphql<{
      readonly agentDialog: {
        readonly messages: ReadonlyArray<{ readonly text: string }>
      }
    }>(
      endpoint,
      `query($agentId: String!, $dialogId: String!) {
          agentDialog(agentId: $agentId, dialogId: $dialogId, limit: 2) {
            messages { text }
          }
        }`,
      { agentId, dialogId: 'dialog-new' },
    )

    expect(limited.agentDialog.messages.map((message) => message.text)).toEqual(
      ['Как дела?', 'Отлично'],
    )
  } finally {
    await server.close()
    await rm(root, { recursive: true, force: true })
  }
})

it('agentDialog отдаёт прочитанные страницы и предупреждение, если следующая страница истории упала', async () => {
  const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-dialog-'))
  const binary = await createFakeCodex(root)
  const server = await createCoreServer({
    port: 0,
    pluginsRoot: root,
    watchPlugins: false,
    dataDir: join(root, 'data'),
    rootDirectory: root,
    database: createInMemoryDatabase(),
    codex: { binary },
  })

  const endpoint = `${server.url}/api/graphql`
  try {
    const agentId = await createTestAgent(endpoint)
    const turns = Array.from({ length: 30 }, (_, index) => ({
      id: `turn-${index}`,
      startedAt: 1_766_800_000 + index * 10,
      completedAt: 1_766_800_005 + index * 10,
      items: [
        {
          id: `u-${index}`,
          type: 'userMessage',
          content: [{ type: 'text', text: `U${index}` }],
        },
        { id: `a-${index}`, type: 'agentMessage', text: `A${index}` },
      ],
    }))

    await writeFile(
      join(root, 'thread-history.json'),
      JSON.stringify({
        'dialog-long': {
          id: 'dialog-long',
          name: 'Длинный диалог',
          preview: 'U0',
          createdAt: 1_766_800_000,
          updatedAt: 1_766_800_300,
          originator: `local-ai-core:${agentId}`,
          parentThreadId: null,
          turns,
        },
      }),
      'utf8',
    )
    await writeFile(
      join(root, 'thread-turns-errors.json'),
      JSON.stringify(['dialog-long']),
      'utf8',
    )

    const dialog = await queryGraphql<{
      readonly agentDialog: {
        readonly warning: string | null
        readonly messages: ReadonlyArray<{
          readonly role: string
          readonly text: string
        }>
      }
    }>(
      endpoint,
      `query($agentId: String!, $dialogId: String!) {
          agentDialog(agentId: $agentId, dialogId: $dialogId) {
            warning
            messages { role text }
          }
        }`,
      { agentId, dialogId: 'dialog-long' },
    )

    expect(dialog.agentDialog.messages).toHaveLength(50)
    expect(dialog.agentDialog.messages[0]).toEqual({
      role: 'user',
      text: 'U5',
    })
    expect(dialog.agentDialog.messages.at(-1)).toEqual({
      role: 'assistant',
      text: 'A29',
    })
    expect(dialog.agentDialog.warning).toContain('Внутренняя ошибка Codex')
  } finally {
    await server.close()
    await rm(root, { recursive: true, force: true })
  }
})

it('agentDialog отдаёт not_found для чужого и несуществующего диалога, agent и adapter_error для сбоя Codex', async () => {
  const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-dialog-'))
  const binary = await createFakeCodex(root)
  const server = await createCoreServer({
    port: 0,
    pluginsRoot: root,
    watchPlugins: false,
    dataDir: join(root, 'data'),
    rootDirectory: root,
    database: createInMemoryDatabase(),
    codex: { binary },
  })

  const endpoint = `${server.url}/api/graphql`
  try {
    const agentId = await createTestAgent(endpoint)
    const thread = {
      name: 'Диалог',
      preview: 'Привет',
      createdAt: 1_766_800_000,
      updatedAt: 1_766_800_300,
      turns: [],
    }

    await writeFile(
      join(root, 'thread-history.json'),
      JSON.stringify({
        'dialog-foreign': {
          ...thread,
          id: 'dialog-foreign',
          originator: 'local-ai-core:another-agent',
          parentThreadId: null,
        },
        'dialog-sub': {
          ...thread,
          id: 'dialog-sub',
          originator: `local-ai-core:${agentId}`,
          parentThreadId: 'dialog-foreign',
        },
        'dialog-broken': {
          ...thread,
          id: 'dialog-broken',
          originator: `local-ai-core:${agentId}`,
          parentThreadId: null,
        },
      }),
      'utf8',
    )
    await writeFile(
      join(root, 'thread-read-errors.json'),
      JSON.stringify(['dialog-broken']),
      'utf8',
    )

    const foreign = await requestGraphql<unknown>(
      endpoint,
      `query($agentId: String!) {
          agentDialog(agentId: $agentId, dialogId: "dialog-foreign") { id }
        }`,
      { agentId },
    )

    expect(foreign.errors?.[0]).toMatchObject({
      message: 'Диалог dialog-foreign не найден',
      extensions: { code: 'not_found' },
    })

    const sub = await requestGraphql<unknown>(
      endpoint,
      `query($agentId: String!) {
          agentDialog(agentId: $agentId, dialogId: "dialog-sub") { id }
        }`,
      { agentId },
    )

    expect(sub.errors?.[0]).toMatchObject({
      message: 'Диалог dialog-sub не найден',
      extensions: { code: 'not_found' },
    })

    const missingDialog = await requestGraphql<unknown>(
      endpoint,
      `query($agentId: String!) {
          agentDialog(agentId: $agentId, dialogId: "dialog-missing") { id }
        }`,
      { agentId },
    )

    expect(missingDialog.errors?.[0]).toMatchObject({
      message: 'Диалог dialog-missing не найден',
      extensions: { code: 'not_found' },
    })

    const missingAgent = await requestGraphql<unknown>(
      endpoint,
      `{ agentDialog(agentId: "no-such-agent", dialogId: "dialog-sub") { id } }`,
    )

    expect(missingAgent.errors?.[0]).toMatchObject({
      message: 'Агент no-such-agent не найден',
      extensions: { code: 'not_found' },
    })

    const broken = await requestGraphql<unknown>(
      endpoint,
      `query($agentId: String!) {
          agentDialog(agentId: $agentId, dialogId: "dialog-broken") { id }
        }`,
      { agentId },
    )

    expect(broken.errors?.[0]).toMatchObject({
      message: 'Не удалось получить диалог агента: Внутренняя ошибка Codex',
      extensions: { code: 'adapter_error' },
    })
  } finally {
    await server.close()
    await rm(root, { recursive: true, force: true })
  }
})

it('agentDialogInferenceRequests отдаёт полное тело запроса по диалогу, limit и пустой список', async () => {
  const root = await mkdtemp(
    join(tmpdir(), 'local-ai-agent-inference-requests-'),
  )

  const binary = await createFakeCodex(root)
  const server = await createCoreServer({
    port: 0,
    pluginsRoot: root,
    watchPlugins: false,
    dataDir: join(root, 'data'),
    rootDirectory: root,
    database: createInMemoryDatabase(),
    codex: { binary },
  })

  const endpoint = `${server.url}/api/graphql`
  try {
    const agentId = await createTestAgent(endpoint)
    await writeFile(
      join(root, 'thread-history.json'),
      JSON.stringify({
        'dialog-1': {
          id: 'dialog-1',
          name: 'Диалог',
          preview: 'Привет',
          createdAt: 1_766_800_000,
          updatedAt: 1_766_800_300,
          originator: `local-ai-core:${agentId}`,
          parentThreadId: null,
          turns: [],
        },
      }),
      'utf8',
    )
    const firstBody = JSON.stringify({
      model: 'gpt-5',
      stream: true,
      input: [{ role: 'user', content: 'Привет' }],
    })

    const secondBody = JSON.stringify({
      model: 'gpt-5',
      stream: true,
      input: [
        { role: 'user', content: 'Привет' },
        { role: 'user', content: 'Ещё' },
      ],
    })

    await writeTraceBundle(join(root, '.codex'), {
      traceId: 'trace-1',
      threadId: 'dialog-1',
      calls: [
        {
          id: 'call-1',
          payloadId: 'raw_payload:1',
          timeMs: 1_766_800_000_000,
          body: firstBody,
          turnId: 'turn-1',
        },
      ],
    })
    await writeTraceBundle(join(root, '.codex'), {
      traceId: 'trace-2',
      threadId: 'dialog-1',
      calls: [
        {
          id: 'call-2',
          payloadId: 'raw_payload:1',
          timeMs: 1_766_800_001_000,
          body: secondBody,
          turnId: 'turn-2',
        },
      ],
    })

    const query = `query($agentId: String!, $limit: Int) {
      agentDialogInferenceRequests(agentId: $agentId, dialogId: "dialog-1", limit: $limit) {
        id traceId createdAt body turnId attempt
      }
    }`

    const all = await queryGraphql<{
      readonly agentDialogInferenceRequests: ReadonlyArray<{
        readonly id: string
        readonly traceId: string
        readonly createdAt: string
        readonly body: string
        readonly turnId: string | null
        readonly attempt: number
      }>
    }>(endpoint, query, { agentId, limit: null })

    expect(all.agentDialogInferenceRequests).toEqual([
      {
        id: 'call-1',
        traceId: 'trace-1',
        createdAt: new Date(1_766_800_000_000).toISOString(),
        body: firstBody,
        turnId: 'turn-1',
        attempt: 1,
      },
      {
        id: 'call-2',
        traceId: 'trace-2',
        createdAt: new Date(1_766_800_001_000).toISOString(),
        body: secondBody,
        turnId: 'turn-2',
        attempt: 1,
      },
    ])

    const limited = await queryGraphql<{
      readonly agentDialogInferenceRequests: ReadonlyArray<{
        readonly id: string
      }>
    }>(endpoint, query, { agentId, limit: 1 })

    expect(limited.agentDialogInferenceRequests.map((item) => item.id)).toEqual(
      ['call-2'],
    )

    await rm(join(root, 'trace-root.json'), { force: true })
    const empty = await queryGraphql<{
      readonly agentDialogInferenceRequests: ReadonlyArray<unknown>
    }>(
      endpoint,
      `query($agentId: String!) {
        agentDialogInferenceRequests(agentId: $agentId, dialogId: "dialog-empty") { id }
      }`,
      { agentId },
    )

    expect(empty.agentDialogInferenceRequests).toEqual([])
    await expect(stat(join(root, 'trace-root.json'))).rejects.toThrow()

    const missingAgent = await requestGraphql<unknown>(
      endpoint,
      `query {
        agentDialogInferenceRequests(agentId: "no-such-agent", dialogId: "dialog-1") { id }
      }`,
    )

    expect(missingAgent.errors?.[0]).toMatchObject({
      message: 'Агент no-such-agent не найден',
      extensions: { code: 'not_found' },
    })
  } finally {
    await server.close()
    await rm(root, { recursive: true, force: true })
  }
})

it('agentDialogInferenceRequests пропускает битый payload и отдаёт остальные запросы', async () => {
  const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-inference-broken-'))
  const binary = await createFakeCodex(root)
  const server = await createCoreServer({
    port: 0,
    pluginsRoot: root,
    watchPlugins: false,
    dataDir: join(root, 'data'),
    rootDirectory: root,
    database: createInMemoryDatabase(),
    codex: { binary },
  })

  const endpoint = `${server.url}/api/graphql`
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  try {
    const agentId = await createTestAgent(endpoint)
    await writeFile(
      join(root, 'thread-history.json'),
      JSON.stringify({
        'dialog-1': {
          id: 'dialog-1',
          name: 'Диалог',
          preview: 'Привет',
          createdAt: 1_766_800_000,
          updatedAt: 1_766_800_300,
          originator: `local-ai-core:${agentId}`,
          parentThreadId: null,
          turns: [],
        },
      }),
      'utf8',
    )
    await writeTraceBundle(join(root, '.codex'), {
      traceId: 'trace-1',
      threadId: 'dialog-1',
      calls: [
        {
          id: 'call-broken',
          payloadId: 'raw_payload:1',
          timeMs: 1_766_800_000_000,
          body: 'not a json',
        },
        {
          id: 'call-ok',
          payloadId: 'raw_payload:2',
          timeMs: 1_766_800_001_000,
          body: '{"ok":true}',
        },
      ],
    })

    const result = await queryGraphql<{
      readonly agentDialogInferenceRequests: ReadonlyArray<{
        readonly id: string
        readonly body: string
      }>
    }>(
      endpoint,
      `query($agentId: String!) {
        agentDialogInferenceRequests(agentId: $agentId, dialogId: "dialog-1") { id body }
      }`,
      { agentId },
    )

    expect(result.agentDialogInferenceRequests).toEqual([
      { id: 'call-ok', body: '{"ok":true}' },
    ])
    expect(warn).toHaveBeenCalled()
  } finally {
    warn.mockRestore()
    await server.close()
    await rm(root, { recursive: true, force: true })
  }
})

it('agentDialogInferenceRequests скрывает запросы чужого, субагентского и несуществующего диалога', async () => {
  const root = await mkdtemp(
    join(tmpdir(), 'local-ai-agent-inference-foreign-'),
  )

  const binary = await createFakeCodex(root)
  const server = await createCoreServer({
    port: 0,
    pluginsRoot: root,
    watchPlugins: false,
    dataDir: join(root, 'data'),
    rootDirectory: root,
    database: createInMemoryDatabase(),
    codex: { binary },
  })

  const endpoint = `${server.url}/api/graphql`
  try {
    const agentId = await createTestAgent(endpoint)
    const otherAgentId = await createAgentOnConfig(endpoint, 'Другой агент')
    const thread = {
      name: 'Диалог',
      preview: 'Привет',
      createdAt: 1_766_800_000,
      updatedAt: 1_766_800_300,
      turns: [],
    }

    await writeFile(
      join(root, 'thread-history.json'),
      JSON.stringify({
        'dialog-own': {
          ...thread,
          id: 'dialog-own',
          originator: `local-ai-core:${agentId}`,
          parentThreadId: null,
        },
        'dialog-foreign': {
          ...thread,
          id: 'dialog-foreign',
          originator: `local-ai-core:${otherAgentId}`,
          parentThreadId: null,
        },
        'dialog-sub': {
          ...thread,
          id: 'dialog-sub',
          originator: `local-ai-core:${agentId}`,
          parentThreadId: 'dialog-own',
        },
      }),
      'utf8',
    )

    const threads = [
      'dialog-own',
      'dialog-foreign',
      'dialog-sub',
      'dialog-missing',
    ]

    for (const [index, threadId] of threads.entries()) {
      await writeTraceBundle(join(root, '.codex'), {
        traceId: `trace-${index + 1}`,
        threadId,
        calls: [
          {
            id: `call-${threadId}`,
            payloadId: 'raw_payload:1',
            timeMs: 1_766_800_000_000,
            body: JSON.stringify({ model: 'gpt-5', stream: true }),
          },
        ],
      })
    }

    const query = (dialogId: string) => `query($agentId: String!) {
      agentDialogInferenceRequests(agentId: $agentId, dialogId: "${dialogId}") { id }
    }`

    const own = await queryGraphql<{
      readonly agentDialogInferenceRequests: ReadonlyArray<{
        readonly id: string
      }>
    }>(endpoint, query('dialog-own'), { agentId })

    expect(own.agentDialogInferenceRequests.map((item) => item.id)).toEqual([
      'call-dialog-own',
    ])

    for (const dialogId of ['dialog-foreign', 'dialog-sub', 'dialog-missing']) {
      const result = await requestGraphql<unknown>(endpoint, query(dialogId), {
        agentId,
      })

      expect(result.errors?.[0]).toMatchObject({
        message: `Диалог ${dialogId} не найден`,
        extensions: { code: 'not_found' },
      })
    }
  } finally {
    await server.close()
    await rm(root, { recursive: true, force: true })
  }
})

it('POST /agents/stream передаёт debugRequests из тела в окружение Codex', async () => {
  const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-stream-debug-'))
  const binary = await createFakeCodex(root)
  const server = await createCoreServer({
    port: 0,
    pluginsRoot: root,
    watchPlugins: false,
    dataDir: join(root, 'data'),
    rootDirectory: root,
    database: createInMemoryDatabase(),
    codex: {
      binary,
      environment: { CODEX_ROLLOUT_TRACE_ROOT: '/server/rollout-traces' },
    },
  })

  const endpoint = `${server.url}/api/graphql`
  const stream = async (
    body: Record<string, unknown>,
  ): Promise<{ readonly status: number }> => {
    const response = await fetch(`${server.url}/agents/stream`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })

    await response.text()
    return { status: response.status }
  }

  try {
    const agentId = await createTestAgent(endpoint)
    const traceRoot = join(root, '.codex', 'rollout-traces')

    expect(
      (await stream({ agentId, message: 'OK', debugRequests: true })).status,
    ).toBe(200)
    expect(await readLastTraceRoot(root)).toBe(traceRoot)

    expect((await stream({ agentId, message: 'OK' })).status).toBe(200)
    expect(await readLastTraceRoot(root)).toBeNull()

    expect(
      (
        await stream({
          agentId,
          message: 'OK',
          sessionId: 'api-thread',
          debugRequests: false,
        })
      ).status,
    ).toBe(200)
    expect(await readLastTraceRoot(root)).toBeNull()

    expect(
      (await stream({ agentId, message: 'OK', debugRequests: 'yes' })).status,
    ).toBe(400)
  } finally {
    await server.close()
    await rm(root, { recursive: true, force: true })
  }
})
