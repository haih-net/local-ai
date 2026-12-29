import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { AgentAdapterEvent } from '../agents/contracts'
import type { AgentTurnResult } from '../agents/contracts'
import {
  CoreCodexManager,
  CoreCodexThreadNotFoundError,
  JsonLineDecoder,
  type CoreCodexContextWindowSource,
  type CoreCodexModelWindowRequest,
  type CoreCodexModelWindowResolver,
} from './CoreCodexManager'

const fakeCodexScript = `#!/usr/bin/env node
const { readFileSync, writeFileSync } = require('node:fs')
const { spawn } = require('node:child_process')
const readline = require('node:readline')

function send(value, newline = true) {
  process.stdout.write(JSON.stringify(value) + (newline ? '\\n' : ''))
}

function notify(method, params) {
  send({ method, params })
}

function completeTurn(threadId, prompt, requestId) {
  send({ id: requestId, result: { turn: { id: 'turn-new' } } })
  if (prompt === 'INVALID') {
    process.stdout.write('not-json\\n')
    return
  }
  if (prompt === 'CANCEL') {
    const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
    writeFileSync('child.pid', String(child.pid))
    return
  }

  notify('item/started', {
    threadId,
    turnId: 'turn-new',
    item: { id: 'tool-1', type: 'commandExecution', command: 'uname', status: 'inProgress' },
  })
  notify('item/completed', {
    threadId,
    turnId: 'turn-new',
    item: { id: 'tool-1', type: 'commandExecution', command: 'uname', status: 'completed', aggregatedOutput: 'Linux', exitCode: 0 },
  })
  notify('item/agentMessage/delta', { threadId, turnId: 'turn-new', itemId: 'message-1', delta: 'Ответ ' })
  notify('item/agentMessage/delta', { threadId, turnId: 'turn-new', itemId: 'message-1', delta: 'Codex' })
  notify('item/completed', {
    threadId,
    turnId: 'turn-new',
    item: { id: 'message-1', type: 'agentMessage', text: 'Ответ Codex' },
  })
  const completed = {
    method: 'turn/completed',
    params: { threadId, turn: { id: 'turn-new', status: 'completed', error: null } },
  }
  if (prompt === 'NO_NEWLINE') {
    send(completed, false)
    process.exit(0)
  }
  send(completed)
}

function historyTurns(threadId) {
  if (threadId === 'thread-long' || threadId === 'thread-partial') {
    const turns = []
    for (let i = 0; i < 40; i += 1) {
      turns.push({
        id: 'long-turn-' + i,
        startedAt: 1766800000 + i * 20,
        completedAt: 1766800010 + i * 20,
        items: [
          { id: 'lu' + i, type: 'userMessage', content: [{ type: 'text', text: 'U' + i }] },
          { id: 'la' + i, type: 'agentMessage', text: 'A' + i, startedAtMs: (1766800010 + i * 20) * 1000 },
        ],
      })
    }
    return turns
  }
  if (threadId === 'thread-big') {
    return [
      {
        id: 'big-turn',
        startedAt: 1766800000,
        completedAt: 1766800010,
        items: [
          { id: 'bu', type: 'userMessage', content: [{ type: 'text', text: 'Большой' }] },
          { id: 'ba', type: 'agentMessage', text: 'A'.repeat(1200000) },
        ],
      },
    ]
  }
  return [
    {
      id: 'turn-1',
      startedAt: 1766800000,
      completedAt: 1766800010,
      items: [
        { id: 'u1', type: 'userMessage', content: [{ type: 'text', text: 'Привет' }], startedAtMs: 1766800000000 },
        { id: 'r1', type: 'reasoning', summary: ['думаю'] },
        { id: 'c1', type: 'commandExecution', command: 'ls', aggregatedOutput: 'file' },
        { id: 'a1', type: 'agentMessage', text: 'Ответ', startedAtMs: 1766800010000 },
      ],
    },
    {
      id: 'turn-2',
      startedAt: 1766800020,
      completedAt: 1766800030,
      items: [
        { id: 'u2', type: 'userMessage', content: [{ type: 'text', text: 'Ещё' }] },
        { id: 'a2', type: 'agentMessage', text: 'Ещё ответ' },
      ],
    },
  ]
}

const input = readline.createInterface({ input: process.stdin })
input.on('line', (line) => {
  const message = JSON.parse(line)
  if (message.method === 'initialize') {
    writeFileSync(
      'process.json',
      JSON.stringify({
        args: process.argv.slice(2),
        codexHome: process.env.CODEX_HOME,
        polzaApiKey: process.env.POLZA_API_KEY,
        agentId: process.env.LOCAL_AI_AGENT_ID,
        agentName: process.env.LOCAL_AI_AGENT_NAME,
        rolloutTraceRoot: process.env.CODEX_ROLLOUT_TRACE_ROOT,
        clientInfo: message.params.clientInfo,
      }),
    )
    send({ id: message.id, result: {} })
    return
  }
  if (message.method === 'thread/start') {
    writeFileSync('thread.json', JSON.stringify(message.params))
    send({ id: message.id, result: { thread: { id: 'thread-new' } } })
    return
  }
  if (message.method === 'thread/resume') {
    writeFileSync('resume.json', JSON.stringify(message.params))
    send({ id: message.id, result: { thread: { id: message.params.threadId } } })
    return
  }
  if (message.method === 'turn/start') {
    writeFileSync('turn.json', JSON.stringify(message.params))
    const prompt = message.params.input[0].text
    completeTurn(message.params.threadId, prompt, message.id)
    return
  }
  if (message.method === 'thread/list') {
    writeFileSync('thread-list.json', JSON.stringify(message.params))
    if (message.params.cursor === undefined || message.params.cursor === null) {
      send({
        id: message.id,
        result: {
          data: [
            {
              id: 'thread-list-1',
              name: 'Первый',
              preview: 'привет',
              createdAt: 1766800000,
              updatedAt: 1766800100,
              originator: 'local-ai-core:agent-list',
            },
          ],
          nextCursor: 'page-2',
        },
      })
    } else {
      send({
        id: message.id,
        result: {
          data: [
            {
              id: 'thread-list-2',
              name: null,
              preview: 'второй',
              createdAt: 1766800200,
              updatedAt: 1766800300,
              originator: 'local-ai-core:agent-list',
            },
          ],
          nextCursor: null,
        },
      })
    }
    return
  }
  if (message.method === 'thread/read') {
    writeFileSync('thread-read.json', JSON.stringify(message.params))
    const threadId = message.params.threadId
    if (threadId === 'thread-timeout') {
      return
    }
    if (threadId === 'thread-missing') {
      send({ id: message.id, error: { code: -32600, message: 'thread not loaded: ' + threadId } })
      return
    }
    if (threadId === 'thread-invalid') {
      send({ id: message.id, error: { code: -32600, message: 'invalid thread id: invalid character' } })
      return
    }
    send({
      id: message.id,
      result: {
        thread: {
          id: threadId,
          name: 'История',
          preview: 'Привет',
          createdAt: 1766800000,
          updatedAt: 1766800600,
          originator: threadId === 'thread-foreign' ? 'local-ai-core:other-agent' : 'local-ai-core:agent-read',
          parentThreadId: threadId === 'thread-sub' ? 'thread-root' : null,
          turns: message.params.includeTurns === true ? historyTurns(threadId) : [],
        },
      },
    })
    return
  }
  if (message.method === 'thread/turns/list') {
    let log = []
    try {
      log = JSON.parse(readFileSync('turns-list.json', 'utf8'))
    } catch {}
    log.push(message.params)
    writeFileSync('turns-list.json', JSON.stringify(log))
    const threadId = message.params.threadId
    if (threadId === 'thread-timeout-turns') {
      return
    }
    if (threadId === 'thread-partial' && message.params.cursor !== undefined) {
      send({ id: message.id, error: { code: -32603, message: 'Внутренняя ошибка Codex' } })
      return
    }
    const all = historyTurns(threadId).slice().reverse()
    const offset = message.params.cursor === undefined ? 0 : Number(message.params.cursor)
    const limit = message.params.limit === undefined ? 25 : message.params.limit
    const page = all.slice(offset, offset + limit)
    const nextOffset = offset + page.length
    send({
      id: message.id,
      result: {
        data: page,
        nextCursor: nextOffset < all.length && page.length > 0 ? String(nextOffset) : null,
        backwardsCursor: null,
      },
    })
    return
  }
  if (message.method === 'turn/interrupt') {
    send({ id: message.id, result: {} })
  }
})
`

/** Создаёт временный исполняемый файл-заглушку без shell-обёртки. */
async function createFixture(): Promise<{
  readonly directory: string
  readonly binary: string
}> {
  const directory = await mkdtemp(join(tmpdir(), 'local-ai-codex-'))
  const binary = join(directory, 'fake-codex')
  await writeFile(binary, fakeCodexScript, 'utf8')
  await chmod(binary, 0o755)
  return { directory, binary }
}

/** Создаёт менеджер с отдельными временными CODEX_HOME и рабочим каталогом. */
function createManager(
  directory: string,
  binary: string,
  environment?: NodeJS.ProcessEnv,
): CoreCodexManager {
  return new CoreCodexManager({
    binary,
    homeDirectory: join(directory, 'home'),
    workingDirectory: directory,
    killTimeoutMs: 100,
    ...(environment === undefined ? {} : { environment }),
  })
}

describe('CoreCodexManager', () => {
  it('передаёт assistant_delta до завершения хода и возвращает итоговый ответ', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)
      await manager.start()
      const events: AgentAdapterEvent[] = []
      let completionSettled = false
      let completionSettledAtDelta: boolean | undefined
      const run = manager.startTurn(
        { turnId: 'turn', prompt: 'OK' },
        (event) => {
          if (
            event.type === 'assistant_delta' &&
            completionSettledAtDelta === undefined
          ) {
            completionSettledAtDelta = completionSettled
          }
          events.push(event)
        },
      )

      void run.completion.then(() => {
        completionSettled = true
      })

      expect(await run.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      expect(completionSettledAtDelta).toBe(false)
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'assistant_delta',
          text: 'Ответ ',
          turnId: 'turn-new',
          itemId: 'message-1',
          itemType: 'agentMessage',
        }),
      )
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'assistant_delta',
          text: 'Codex',
          turnId: 'turn-new',
          itemId: 'message-1',
        }),
      )
      expect(events).toContainEqual({
        type: 'assistant_message',
        text: 'Ответ Codex',
        turnId: 'turn-new',
        itemId: 'message-1',
        itemType: 'agentMessage',
      })
      expect(events).toContainEqual({
        type: 'turn_started',
        turnId: 'turn-new',
        status: 'inProgress',
      })
      expect(events).toContainEqual({
        type: 'turn_completed',
        turnId: 'turn-new',
        status: 'completed',
      })
      expect(events.some((event) => event.type === 'tool_result')).toBe(true)

      const turn = JSON.parse(
        await readFile(join(fixture.directory, 'turn.json'), 'utf8'),
      ) as Record<string, unknown>

      const processInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as { readonly args: readonly string[]; readonly codexHome: string }

      expect(turn).not.toHaveProperty('approvalPolicy')
      expect(turn).not.toHaveProperty('sandboxPolicy')
      expect(processInfo.args).toEqual([
        'app-server',
        '--listen',
        'stdio://',
        '-c',
        'features.plugins=false',
      ])
      expect(processInfo.codexHome).toBe(join(fixture.directory, 'home'))
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('передаёт провайдера и переопределения настроек параметрами процесса', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)
      await manager.start()
      const run = manager.startTurn(
        {
          turnId: 'turn',
          prompt: 'OK',
          model: 'qwen3.5-9b',
          modelProvider: 'lmstudio',
          config: {
            instructions: '',
            'skills.include_instructions': false,
            'features.goals': false,
            project_doc_max_bytes: 0,
          },
        },
        () => undefined,
      )

      expect(await run.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const processInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as { readonly args: readonly string[] }

      const thread = JSON.parse(
        await readFile(join(fixture.directory, 'thread.json'), 'utf8'),
      ) as Record<string, unknown>

      expect(processInfo.args).toEqual([
        'app-server',
        '--listen',
        'stdio://',
        '-c',
        'features.goals=false',
        '-c',
        'instructions=""',
        '-c',
        'project_doc_max_bytes=0',
        '-c',
        'skills.include_instructions=false',
        '-c',
        'features.plugins=false',
      ])
      expect(thread).toMatchObject({
        model: 'qwen3.5-9b',
        modelProvider: 'lmstudio',
      })
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('выключает плагины в процессе, даже если настройки просят их включить', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)
      await manager.start()
      const run = manager.startTurn(
        {
          turnId: 'turn',
          prompt: 'OK',
          config: { 'features.plugins': true },
        },
        () => undefined,
      )

      expect(await run.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const processInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as { readonly args: readonly string[] }

      expect(processInfo.args).toEqual([
        'app-server',
        '--listen',
        'stdio://',
        '-c',
        'features.plugins=true',
        '-c',
        'features.plugins=false',
      ])
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('передаёт инструкции, безопасность и остальные настройки в параметрах запроса', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)
      await manager.start()
      const run = manager.startTurn(
        {
          turnId: 'turn',
          prompt: 'OK',
          baseInstructions: 'Базовые инструкции',
          developerInstructions: 'Инструкции разработчика',
          approvalPolicy: 'untrusted',
          approvalsReviewer: 'auto_review',
          sandbox: 'read-only',
          reasoningSummary: 'concise',
          serviceTier: 'fast',
          threadConfig: {
            web_search: 'disabled',
            features: { goals: false },
          },
        },
        () => undefined,
      )

      expect(await run.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const thread = JSON.parse(
        await readFile(join(fixture.directory, 'thread.json'), 'utf8'),
      ) as Record<string, unknown>

      const turn = JSON.parse(
        await readFile(join(fixture.directory, 'turn.json'), 'utf8'),
      ) as Record<string, unknown>

      expect(thread).toMatchObject({
        baseInstructions: 'Базовые инструкции',
        developerInstructions: 'Инструкции разработчика',
        approvalPolicy: 'untrusted',
        approvalsReviewer: 'auto_review',
        sandbox: 'read-only',
        serviceTier: 'fast',
        config: {
          web_search: 'disabled',
          features: { goals: false },
        },
      })
      expect(turn).toMatchObject({
        approvalPolicy: 'untrusted',
        approvalsReviewer: 'auto_review',
        summary: 'concise',
        serviceTier: 'fast',
      })
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('принимает последний JSON-кадр без завершающего перевода строки', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)
      await manager.start()
      const run = manager.startTurn(
        { turnId: 'turn', prompt: 'NO_NEWLINE' },
        () => undefined,
      )

      expect(await run.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('передаёт Codex переменную ключа из окружения процесса', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary, {
        ...process.env,
        POLZA_API_KEY: 'test-key',
      })

      await manager.start()
      const run = manager.startTurn(
        { turnId: 'turn', prompt: 'OK' },
        () => undefined,
      )

      expect(await run.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const processInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as { readonly polzaApiKey?: string }

      expect(processInfo.polzaApiKey).toBe('test-key')
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('продолжает тред с правами пользователя и выбранным CODEX_HOME', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)
      await manager.start()
      const events: AgentAdapterEvent[] = []
      const run = manager.startTurn(
        {
          turnId: 'turn',
          prompt: 'OK',
          sessionId: 'thread-old',
          modelProvider: 'lmstudio',
        },
        (event) => events.push(event),
      )

      expect(await run.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      expect(events).toContainEqual({
        type: 'session_changed',
        sessionId: 'thread-old',
      })
      const resume = JSON.parse(
        await readFile(join(fixture.directory, 'resume.json'), 'utf8'),
      ) as Record<string, unknown>

      expect(resume).toMatchObject({
        threadId: 'thread-old',
        modelProvider: 'lmstudio',
      })
      expect(resume).not.toHaveProperty('approvalPolicy')
      expect(resume).not.toHaveProperty('sandbox')
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('завершает только ход с ошибкой при повреждённом JSON-RPC', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)
      await manager.start()
      const run = manager.startTurn(
        { turnId: 'turn', prompt: 'INVALID' },
        () => undefined,
      )

      expect(await run.completion).toMatchObject({
        status: 'failed',
        error: { code: 'protocol_error' },
      })
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('отменяет ход вместе с дочерним деревом процессов', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)
      await manager.start()
      const run = manager.startTurn(
        { turnId: 'turn', prompt: 'CANCEL' },
        () => undefined,
      )

      const pidPath = join(fixture.directory, 'child.pid')
      let childPid = 0
      const deadline = Date.now() + 1_000
      while (childPid === 0 && Date.now() < deadline) {
        try {
          childPid = Number(await readFile(pidPath, 'utf8'))
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 10))
        }
      }
      expect(childPid).toBeGreaterThan(0)

      await run.cancel()
      expect(await run.completion).toEqual({ status: 'cancelled' })
      await waitForProcessExit(childPid)
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('передаёт agentId в clientInfo.name как local-ai-core:<agentId>', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)
      await manager.start()
      const run = manager.startTurn(
        { turnId: 'turn', prompt: 'OK', agentId: 'agent-123' },
        () => undefined,
      )

      expect(await run.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const processInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as { readonly clientInfo?: Record<string, unknown> }

      expect(processInfo.clientInfo).toEqual({
        name: 'local-ai-core:agent-123',
        title: 'Ядро Local AI',
        version: '0.1.0',
      })
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('передаёт agentId и agentName в окружение процесса Codex', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary, {})
      await manager.start()
      const run = manager.startTurn(
        {
          turnId: 'turn',
          prompt: 'OK',
          agentId: 'agent-123',
          agentName: 'Бэкенд-программист',
        },
        () => undefined,
      )

      expect(await run.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const processInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as {
        readonly agentId?: string
        readonly agentName?: string
      }

      expect(processInfo.agentId).toBe('agent-123')
      expect(processInfo.agentName).toBe('Бэкенд-программист')
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('включает CODEX_ROLLOUT_TRACE_ROOT при debugRequests и убирает его из окружения при выключенном', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary, {
        CODEX_ROLLOUT_TRACE_ROOT: '/server/rollout-traces',
      })

      await manager.start()

      const enabled = manager.startTurn(
        { turnId: 'turn', prompt: 'OK', debugRequests: true },
        () => undefined,
      )

      expect(await enabled.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const enabledInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as { readonly rolloutTraceRoot?: string }

      expect(enabledInfo.rolloutTraceRoot).toBe(
        join(fixture.directory, 'home', 'rollout-traces'),
      )

      const disabled = manager.startTurn(
        { turnId: 'turn-2', prompt: 'OK', debugRequests: false },
        () => undefined,
      )

      expect(await disabled.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const disabledInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as { readonly rolloutTraceRoot?: string }

      expect(disabledInfo.rolloutTraceRoot).toBeUndefined()

      const omitted = manager.startTurn(
        { turnId: 'turn-3', prompt: 'OK' },
        () => undefined,
      )

      expect(await omitted.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const omittedInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as { readonly rolloutTraceRoot?: string }

      expect(omittedInfo.rolloutTraceRoot).toBeUndefined()
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('не задаёт LOCAL_AI_AGENT_ID и LOCAL_AI_AGENT_NAME без agentId и agentName', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary, {})
      await manager.start()
      const run = manager.startTurn(
        { turnId: 'turn', prompt: 'OK', agentId: '  ', agentName: '' },
        () => undefined,
      )

      expect(await run.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const processInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as {
        readonly agentId?: string
        readonly agentName?: string
      }

      expect(processInfo.agentId).toBeUndefined()
      expect(processInfo.agentName).toBeUndefined()
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('использует local-ai-core без agentId и при недопустимом agentId', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)
      await manager.start()
      const first = manager.startTurn(
        { turnId: 'turn', prompt: 'OK' },
        () => undefined,
      )

      expect(await first.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const firstInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as { readonly clientInfo?: Record<string, unknown> }

      expect(firstInfo.clientInfo).toEqual({
        name: 'local-ai-core',
        title: 'Ядро Local AI',
        version: '0.1.0',
      })

      const second = manager.startTurn(
        { turnId: 'turn-2', prompt: 'OK', agentId: 'агент 1/2' },
        () => undefined,
      )

      expect(await second.completion).toEqual({
        status: 'succeeded',
        result: 'Ответ Codex',
      })
      const secondInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as { readonly clientInfo?: Record<string, unknown> }

      expect(secondInfo.clientInfo).toMatchObject({ name: 'local-ai-core' })
      await manager.close()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })
})

/** Заглушка Codex, которая проигрывает сценарий уведомлений о токенах из файла. */
const tokenCodexScript = `#!/usr/bin/env node
const { readFileSync } = require('node:fs')
const readline = require('node:readline')

function send(value) {
  process.stdout.write(JSON.stringify(value) + '\\n')
}

function notify(method, params) {
  send({ method, params })
}

readline.createInterface({ input: process.stdin }).on('line', (line) => {
  const message = JSON.parse(line)
  if (message.method === 'initialize') {
    send({ id: message.id, result: {} })
    return
  }
  if (message.method === 'thread/start') {
    send({ id: message.id, result: { thread: { id: 'token-thread' } } })
    return
  }
  if (message.method === 'thread/resume') {
    send({ id: message.id, result: { thread: { id: message.params.threadId } } })
    return
  }
  if (message.method === 'turn/start') {
    const scenario = JSON.parse(readFileSync('token-scenario.json', 'utf8'))
    const turnId = scenario.turnId ?? 'token-turn'
    send({ id: message.id, result: { turn: { id: turnId } } })
    setTimeout(() => {
      for (const event of scenario.events) {
        notify('thread/tokenUsage/updated', {
          threadId: event.threadId ?? scenario.threadId ?? 'token-thread',
          turnId: event.turnId ?? turnId,
          tokenUsage: event.tokenUsage,
        })
      }
      notify('turn/completed', {
        threadId: 'token-thread',
        turn: { id: turnId, status: 'completed', error: null },
      })
    }, 20)
    return
  }
  if (message.method === 'turn/interrupt') {
    send({ id: message.id, result: {} })
  }
})
`

interface TokenBreakdown {
  readonly inputTokens: number
  readonly cachedInputTokens: number
  readonly cacheWriteInputTokens: number
  readonly outputTokens: number
  readonly reasoningOutputTokens: number
  readonly totalTokens: number
}

/** Собирает разбивку токенов, подставляя нули для неуказанных компонент. */
function breakdown(amounts: Partial<TokenBreakdown> = {}): TokenBreakdown {
  return {
    inputTokens: amounts.inputTokens ?? 0,
    cachedInputTokens: amounts.cachedInputTokens ?? 0,
    cacheWriteInputTokens: amounts.cacheWriteInputTokens ?? 0,
    outputTokens: amounts.outputTokens ?? 0,
    reasoningOutputTokens: amounts.reasoningOutputTokens ?? 0,
    totalTokens: amounts.totalTokens ?? 0,
  }
}

interface TokenScenarioEvent {
  readonly threadId?: string
  readonly turnId?: string
  readonly tokenUsage: {
    readonly total: TokenBreakdown
    readonly last: TokenBreakdown
    readonly modelContextWindow: number | null
  }
}

interface TokenScenario {
  readonly threadId?: string
  readonly turnId?: string
  readonly events: readonly TokenScenarioEvent[]
}

interface TokenScenarioOptions {
  readonly scenario: TokenScenario
  readonly contextWindow?: CoreCodexContextWindowSource
  readonly resolveModelContextWindow?: CoreCodexModelWindowResolver
  readonly model?: string
  readonly modelProvider?: string
}

interface TokenScenarioResult {
  readonly events: readonly AgentAdapterEvent[]
  readonly tokenEvents: readonly Extract<
    AgentAdapterEvent,
    { type: 'token_usage' }
  >[]
  readonly result: AgentTurnResult
}

/** Запускает менеджер на заглушке и возвращает его события вместе с итогом хода. */
async function runTokenScenario(
  options: TokenScenarioOptions,
): Promise<TokenScenarioResult> {
  const directory = await mkdtemp(join(tmpdir(), 'local-ai-codex-tokens-'))
  const binary = join(directory, 'fake-codex')
  await writeFile(binary, tokenCodexScript, 'utf8')
  await chmod(binary, 0o755)
  await writeFile(
    join(directory, 'token-scenario.json'),
    JSON.stringify(options.scenario),
    'utf8',
  )
  const manager = new CoreCodexManager({
    binary,
    homeDirectory: join(directory, 'home'),
    workingDirectory: directory,
    killTimeoutMs: 100,
    ...(options.resolveModelContextWindow === undefined
      ? {}
      : { resolveModelContextWindow: options.resolveModelContextWindow }),
  })

  try {
    await manager.start()
    const events: AgentAdapterEvent[] = []
    const run = manager.startTurn(
      {
        turnId: 'turn',
        prompt: 'TOKENS',
        ...(options.model === undefined ? {} : { model: options.model }),
        ...(options.modelProvider === undefined
          ? {}
          : { modelProvider: options.modelProvider }),
        ...(options.contextWindow === undefined
          ? {}
          : { contextWindow: options.contextWindow }),
      },
      (event) => events.push(event),
    )

    const result = await run.completion
    return {
      events,
      tokenEvents: events.filter(
        (event): event is Extract<AgentAdapterEvent, { type: 'token_usage' }> =>
          event.type === 'token_usage',
      ),
      result,
    }
  } finally {
    await manager.close()
    await rm(directory, { recursive: true, force: true })
  }
}

/** Возвращает событие `thread/tokenUsage/updated` без привязки к треду и ходу. */
function tokenEvent(
  total: TokenBreakdown,
  last: TokenBreakdown,
  modelContextWindow: number | null,
): TokenScenarioEvent {
  return { tokenUsage: { total, last, modelContextWindow } }
}

describe('CoreCodexManager: расход токенов', () => {
  it('первый шаг берёт turn из last, а следующие шаги суммируют дельты total', async () => {
    const firstStep = breakdown({
      inputTokens: 1000,
      cachedInputTokens: 500,
      outputTokens: 200,
      reasoningOutputTokens: 50,
      totalTokens: 1200,
    })

    const secondStep = breakdown({
      inputTokens: 800,
      cachedInputTokens: 300,
      outputTokens: 100,
      reasoningOutputTokens: 20,
      totalTokens: 900,
    })

    const scenario = await runTokenScenario({
      scenario: {
        events: [
          tokenEvent(
            breakdown({
              inputTokens: 5000,
              cachedInputTokens: 2000,
              outputTokens: 300,
              reasoningOutputTokens: 100,
              totalTokens: 5300,
            }),
            firstStep,
            122000,
          ),
          tokenEvent(
            breakdown({
              inputTokens: 5800,
              cachedInputTokens: 2300,
              outputTokens: 400,
              reasoningOutputTokens: 120,
              totalTokens: 6200,
            }),
            secondStep,
            122000,
          ),
        ],
      },
    })

    expect(scenario.tokenEvents).toHaveLength(2)
    expect(scenario.tokenEvents[0]).toEqual({
      type: 'token_usage',
      turnId: 'token-turn',
      turn: firstStep,
      step: firstStep,
      context: { tokens: 1000, window: 122000, estimated: false },
    })
    expect(scenario.tokenEvents[1]).toEqual({
      type: 'token_usage',
      turnId: 'token-turn',
      turn: breakdown({
        inputTokens: 1800,
        cachedInputTokens: 800,
        outputTokens: 300,
        reasoningOutputTokens: 70,
        totalTokens: 2100,
      }),
      step: secondStep,
      context: { tokens: 800, window: 122000, estimated: false },
    })

    const lastTokenIndex = scenario.events.reduce(
      (last, event, index) => (event.type === 'token_usage' ? index : last),
      -1,
    )

    const completedIndex = scenario.events.findIndex(
      (event) => event.type === 'turn_completed',
    )

    expect(lastTokenIndex).toBeGreaterThan(-1)
    expect(completedIndex).toBeGreaterThan(lastTokenIndex)
  })

  it('не публикует событие для дубликата с прежними total и last', async () => {
    const step = breakdown({
      inputTokens: 1000,
      cachedInputTokens: 500,
      outputTokens: 200,
      totalTokens: 1200,
    })

    const scenario = await runTokenScenario({
      scenario: {
        events: [
          tokenEvent(step, step, 122000),
          tokenEvent(step, step, 122000),
        ],
      },
    })

    expect(scenario.tokenEvents).toHaveLength(1)
    expect(scenario.result).toMatchObject({ status: 'succeeded' })
  })

  it('публикует событие с новым окном при смене modelContextWindow', async () => {
    const step = breakdown({
      inputTokens: 1000,
      cachedInputTokens: 500,
      outputTokens: 200,
      totalTokens: 1200,
    })

    const scenario = await runTokenScenario({
      scenario: {
        events: [
          tokenEvent(step, step, 122000),
          tokenEvent(step, step, 200000),
        ],
      },
    })

    expect(scenario.tokenEvents).toHaveLength(2)
    expect(scenario.tokenEvents[1]?.context).toEqual({
      tokens: 1000,
      window: 200000,
      estimated: false,
    })
    expect(scenario.tokenEvents[1]?.turn).toEqual(scenario.tokenEvents[0]?.turn)
  })

  it('помечает fill_to_context_window оценкой, не прибавляет расход и сбрасывает baseline', async () => {
    const step = breakdown({
      inputTokens: 1000,
      cachedInputTokens: 500,
      outputTokens: 200,
      reasoningOutputTokens: 50,
      totalTokens: 1200,
    })

    const scenario = await runTokenScenario({
      scenario: {
        events: [
          tokenEvent(step, step, 258400),
          tokenEvent(
            breakdown({ totalTokens: 258400 }),
            breakdown({ totalTokens: 257200 }),
            258400,
          ),
          tokenEvent(
            breakdown({
              inputTokens: 500,
              outputTokens: 100,
              totalTokens: 259000,
            }),
            breakdown({
              inputTokens: 500,
              outputTokens: 100,
              totalTokens: 600,
            }),
            258400,
          ),
        ],
      },
    })

    expect(scenario.tokenEvents).toHaveLength(3)
    const fill = scenario.tokenEvents[1]
    expect(fill?.context).toEqual({
      tokens: 258400,
      window: 258400,
      estimated: true,
    })
    expect(fill).not.toHaveProperty('step')
    expect(fill?.turn.totalTokens).toBe(1200)

    const afterFill = scenario.tokenEvents[2]
    expect(afterFill?.turn).toEqual(
      breakdown({
        inputTokens: 1500,
        cachedInputTokens: 500,
        outputTokens: 300,
        reasoningOutputTokens: 50,
        totalTokens: 1800,
      }),
    )
    expect(afterFill?.step).toEqual(
      breakdown({ inputTokens: 500, outputTokens: 100, totalTokens: 600 }),
    )
    expect(afterFill?.context).toEqual({
      tokens: 500,
      window: 258400,
      estimated: false,
    })
  })

  it('отдаёт оценку контекста из last для recompute_token_usage', async () => {
    const step = breakdown({
      inputTokens: 1000,
      cachedInputTokens: 500,
      outputTokens: 200,
      reasoningOutputTokens: 50,
      totalTokens: 1200,
    })

    const scenario = await runTokenScenario({
      scenario: {
        events: [
          tokenEvent(step, step, 122000),
          tokenEvent(step, breakdown({ totalTokens: 900 }), 122000),
        ],
      },
    })

    expect(scenario.tokenEvents).toHaveLength(2)
    const recompute = scenario.tokenEvents[1]
    expect(recompute?.context).toEqual({
      tokens: 900,
      window: 122000,
      estimated: true,
    })
    expect(recompute).not.toHaveProperty('step')
    expect(recompute?.turn.totalTokens).toBe(1200)
  })

  it('игнорирует уведомления чужого треда и чужого хода', async () => {
    const foreign = breakdown({
      inputTokens: 9000,
      outputTokens: 900,
      totalTokens: 9900,
    })

    const own = breakdown({
      inputTokens: 1000,
      cachedInputTokens: 500,
      outputTokens: 200,
      totalTokens: 1200,
    })

    const scenario = await runTokenScenario({
      scenario: {
        events: [
          { ...tokenEvent(foreign, foreign, 122000), threadId: 'other-thread' },
          { ...tokenEvent(foreign, foreign, 122000), turnId: 'other-turn' },
          tokenEvent(own, own, 122000),
        ],
      },
    })

    expect(scenario.tokenEvents).toHaveLength(1)
    expect(scenario.tokenEvents[0]?.turn).toEqual(own)
    expect(scenario.tokenEvents[0]?.step).toEqual(own)
  })

  it('берёт окно из modelContextWindow для встроенного OpenAI', async () => {
    const step = breakdown({
      inputTokens: 1000,
      cachedInputTokens: 500,
      outputTokens: 200,
      totalTokens: 1200,
    })

    const scenario = await runTokenScenario({
      scenario: { events: [tokenEvent(step, step, 122000)] },
    })

    expect(scenario.tokenEvents[0]?.context.window).toBe(122000)
  })

  it('отдаёт null, если встроенный OpenAI не сообщил modelContextWindow', async () => {
    const step = breakdown({
      inputTokens: 1000,
      cachedInputTokens: 500,
      outputTokens: 200,
      totalTokens: 1200,
    })

    const scenario = await runTokenScenario({
      scenario: { events: [tokenEvent(step, step, null)] },
    })

    expect(scenario.tokenEvents[0]?.context.window).toBeNull()
  })

  it('берёт окно внешнего провайдера из каталога и не показывает synthetic 258400', async () => {
    const step = breakdown({
      inputTokens: 1000,
      cachedInputTokens: 500,
      outputTokens: 200,
      totalTokens: 1200,
    })

    const second = breakdown({
      inputTokens: 800,
      cachedInputTokens: 300,
      outputTokens: 100,
      totalTokens: 900,
    })

    const calls: CoreCodexModelWindowRequest[] = []
    const scenario = await runTokenScenario({
      contextWindow: {
        kind: 'external',
        modelProvider: 'polza',
        baseUrl: 'https://polza.ai/api/v1/',
        envKey: 'POLZA_API_KEY',
        model: 'deepseek/deepseek-v4.1-flash-1214',
      },
      resolveModelContextWindow: async (request) => {
        calls.push(request)
        return 122000
      },
      scenario: {
        events: [
          tokenEvent(step, step, 258400),
          tokenEvent(
            breakdown({
              inputTokens: 1800,
              cachedInputTokens: 800,
              outputTokens: 300,
              totalTokens: 2100,
            }),
            second,
            258400,
          ),
        ],
      },
    })

    expect(calls).toEqual([
      {
        modelProvider: 'polza',
        baseUrl: 'https://polza.ai/api/v1/',
        envKey: 'POLZA_API_KEY',
        model: 'deepseek/deepseek-v4.1-flash-1214',
      },
    ])
    expect(scenario.tokenEvents).toHaveLength(2)
    expect(scenario.tokenEvents[0]?.context.window).toBe(122000)
    expect(scenario.tokenEvents[1]?.context.window).toBe(122000)
  })

  it('не роняет ход и отдаёт null, если каталог внешнего провайдера недоступен', async () => {
    const step = breakdown({
      inputTokens: 1000,
      cachedInputTokens: 500,
      outputTokens: 200,
      totalTokens: 1200,
    })

    const scenario = await runTokenScenario({
      contextWindow: {
        kind: 'external',
        modelProvider: 'polza',
        baseUrl: 'https://polza.ai/api/v1/',
        model: 'deepseek/deepseek-v4.1-flash-1214',
      },
      resolveModelContextWindow: async () => {
        throw new Error('каталог недоступен')
      },
      scenario: { events: [tokenEvent(step, step, 258400)] },
    })

    expect(scenario.result).toMatchObject({ status: 'succeeded' })
    expect(scenario.tokenEvents[0]?.context.window).toBeNull()
  })

  it('отдаёт null для неизвестного провайдера и не пропускает 258400', async () => {
    const step = breakdown({
      inputTokens: 1000,
      cachedInputTokens: 500,
      outputTokens: 200,
      totalTokens: 1200,
    })

    const scenario = await runTokenScenario({
      contextWindow: { kind: 'unknown' },
      scenario: { events: [tokenEvent(step, step, 258400)] },
    })

    expect(scenario.tokenEvents[0]?.context.window).toBeNull()
  })
})

describe('JsonLineDecoder', () => {
  it('восстанавливает строки из разорванных UTF-8 chunk и нескольких кадров', () => {
    const decoder = new JsonLineDecoder(1_024)
    const bytes = Buffer.from('{"text":"Привет"}\n{"ok":true}\n', 'utf8')
    const first = decoder.push(bytes.subarray(0, 12))
    const second = decoder.push(bytes.subarray(12))

    expect(first).toEqual([])
    expect(second).toEqual(['{"text":"Привет"}', '{"ok":true}'])
  })

  it('собирает кадр больше мегабайта из множества chunk без лимита', () => {
    const decoder = new JsonLineDecoder()
    const text = 'Я'.repeat(400_000)
    const frame = Buffer.from(`{"text":"${text}"}\n`, 'utf8')
    const lines: string[] = []
    for (let offset = 0; offset < frame.length; offset += 65_536) {
      lines.push(...decoder.push(frame.subarray(offset, offset + 65_536)))
    }

    expect(lines).toHaveLength(1)
    expect(JSON.parse(lines[0] ?? '') as { readonly text: string }).toEqual({
      text,
    })
  })

  it('прерывает незавершённый кадр больше явного лимита', () => {
    const decoder = new JsonLineDecoder(1_024)

    expect(() => decoder.push(Buffer.alloc(2_048, 0x61))).toThrow(
      'Незавершённая строка протокола превышает допустимый размер',
    )
  })

  it('прерывает завершённую строку больше явного лимита', () => {
    const decoder = new JsonLineDecoder(1_024)

    expect(() => decoder.push(Buffer.from(`${'a'.repeat(2_000)}\n`))).toThrow(
      'Строка протокола превышает допустимый размер',
    )
  })

  it('отдаёт последний кадр без перевода строки в finish', () => {
    const decoder = new JsonLineDecoder()
    decoder.push(Buffer.from('{"ok":true}', 'utf8'))

    expect(decoder.finish()).toBe('{"ok":true}')
    expect(decoder.finish()).toBeUndefined()
  })

  it('читает треды через thread/list с пагинацией и useStateDbOnly', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)

      const threads = await manager.listThreads({ agentId: 'agent-list' })

      expect(threads.map((thread) => thread.id)).toEqual([
        'thread-list-1',
        'thread-list-2',
      ])
      expect(threads[0]).toMatchObject({
        title: 'Первый',
        preview: 'привет',
        originator: 'local-ai-core:agent-list',
      })
      const listParams = JSON.parse(
        await readFile(join(fixture.directory, 'thread-list.json'), 'utf8'),
      ) as Record<string, unknown>

      expect(listParams).toMatchObject({
        cursor: 'page-2',
        archived: false,
        useStateDbOnly: true,
      })
      const processInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as {
        readonly clientInfo?: Record<string, unknown>
        readonly agentId?: string
      }

      expect(processInfo.clientInfo).toMatchObject({
        name: 'local-ai-core:agent-list',
      })
      expect(processInfo.agentId).toBe('agent-list')
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })
})

describe('CoreCodexManager: история треда', () => {
  it('читает тред без ходов и отдаёт последние сообщения страницами thread/turns/list', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)

      const details = await manager.readThread({
        agentId: 'agent-read',
        threadId: 'thread-read',
        limit: 3,
      })

      expect(details.thread).toMatchObject({
        id: 'thread-read',
        title: 'История',
        originator: 'local-ai-core:agent-read',
      })
      expect(details.messages).toEqual([
        {
          role: 'assistant',
          text: 'Ответ',
          createdAt: new Date(1_766_800_010_000).toISOString(),
        },
        {
          role: 'user',
          text: 'Ещё',
          createdAt: new Date(1_766_800_020_000).toISOString(),
        },
        {
          role: 'assistant',
          text: 'Ещё ответ',
          createdAt: new Date(1_766_800_020_000).toISOString(),
        },
      ])
      const readParams = JSON.parse(
        await readFile(join(fixture.directory, 'thread-read.json'), 'utf8'),
      ) as Record<string, unknown>

      expect(readParams).toMatchObject({
        threadId: 'thread-read',
        includeTurns: false,
      })
      const turnsParams = JSON.parse(
        await readFile(join(fixture.directory, 'turns-list.json'), 'utf8'),
      ) as readonly Record<string, unknown>[]

      expect(turnsParams).toHaveLength(1)
      expect(turnsParams[0]).toMatchObject({
        threadId: 'thread-read',
        sortDirection: 'desc',
        itemsView: 'full',
      })
      const processInfo = JSON.parse(
        await readFile(join(fixture.directory, 'process.json'), 'utf8'),
      ) as {
        readonly clientInfo?: Record<string, unknown>
        readonly agentId?: string
      }

      expect(processInfo.clientInfo).toMatchObject({
        name: 'local-ai-core:agent-read',
      })
      expect(processInfo.agentId).toBe('agent-read')
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('собирает длинную историю по страницам и останавливается на лимите сообщений', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)

      const details = await manager.readThread({
        agentId: 'agent-read',
        threadId: 'thread-long',
        limit: 60,
      })

      expect(details.thread.id).toBe('thread-long')
      expect(details.messages).toHaveLength(60)
      expect(details.messages[0]).toMatchObject({ role: 'user', text: 'U10' })
      expect(details.messages.at(-1)).toMatchObject({
        role: 'assistant',
        text: 'A39',
      })
      const requests = JSON.parse(
        await readFile(join(fixture.directory, 'turns-list.json'), 'utf8'),
      ) as readonly Record<string, unknown>[]

      expect(requests).toHaveLength(2)
      expect(requests[0]).toMatchObject({
        threadId: 'thread-long',
        limit: 25,
        sortDirection: 'desc',
        itemsView: 'full',
      })
      expect(requests[0]?.cursor).toBeUndefined()
      expect(requests[1]?.cursor).toBe('25')
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('читает тред, у которого сообщение не помещается в мегабайт', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)

      const details = await manager.readThread({
        agentId: 'agent-read',
        threadId: 'thread-big',
      })

      expect(details.messages.map((message) => message.role)).toEqual([
        'user',
        'assistant',
      ])
      expect(details.messages[1]?.text).toHaveLength(1_200_000)
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('отдаёт уже прочитанные страницы с предупреждением, если следующая страница упала', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)

      const details = await manager.readThread({
        agentId: 'agent-read',
        threadId: 'thread-partial',
        limit: 60,
      })

      expect(details.messages).toHaveLength(50)
      expect(details.messages[0]).toMatchObject({ role: 'user', text: 'U15' })
      expect(details.messages.at(-1)).toMatchObject({
        role: 'assistant',
        text: 'A39',
      })
      expect(details.warning).toContain('Внутренняя ошибка Codex')
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('не запрашивает ходы, когда лимит сообщений нулевой', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)

      const details = await manager.readThread({
        agentId: 'agent-read',
        threadId: 'thread-read',
        limit: 0,
      })

      expect(details.messages).toEqual([])
      await expect(
        readFile(join(fixture.directory, 'turns-list.json'), 'utf8'),
      ).rejects.toThrow()
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('возвращает всю переписку треда без лимита', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)

      const details = await manager.readThread({
        agentId: 'agent-read',
        threadId: 'thread-read',
      })

      expect(details.messages.map((message) => message.role)).toEqual([
        'user',
        'assistant',
        'user',
        'assistant',
      ])
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('не отдаёт тред другого агента и субагентское ответвление', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)

      await expect(
        manager.readThread({
          agentId: 'agent-read',
          threadId: 'thread-foreign',
        }),
      ).rejects.toBeInstanceOf(CoreCodexThreadNotFoundError)
      await expect(
        manager.readThread({ agentId: 'agent-read', threadId: 'thread-sub' }),
      ).rejects.toBeInstanceOf(CoreCodexThreadNotFoundError)
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('отдаёт not_found, когда Codex не нашёл тред или id некорректен', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)

      await expect(
        manager.readThread({
          agentId: 'agent-read',
          threadId: 'thread-missing',
        }),
      ).rejects.toBeInstanceOf(CoreCodexThreadNotFoundError)
      await expect(
        manager.readThread({
          agentId: 'agent-read',
          threadId: 'thread-invalid',
        }),
      ).rejects.toBeInstanceOf(CoreCodexThreadNotFoundError)
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })

  it('прерывает чтение треда по таймауту', async () => {
    const fixture = await createFixture()
    try {
      const manager = createManager(fixture.directory, fixture.binary)

      await expect(
        manager.readThread({
          agentId: 'agent-read',
          threadId: 'thread-timeout',
          timeoutMs: 1_000,
        }),
      ).rejects.toThrow('Codex не ответил на thread/read')
    } finally {
      await rm(fixture.directory, { recursive: true, force: true })
    }
  })
})

/** Ждёт исчезновения процесса после группового SIGTERM или SIGKILL. */
async function waitForProcessExit(pid: number): Promise<void> {
  const deadline = Date.now() + 1_000
  while (Date.now() < deadline) {
    try {
      process.kill(pid, 0)
      await new Promise((resolve) => setTimeout(resolve, 10))
    } catch {
      return
    }
  }
  throw new Error(`Дочерний процесс ${pid} остался после отмены`)
}
