import { describe, expect, it } from 'vitest'

import type { AgentTurnInput } from '../agents/contracts'
import {
  buildTurnRequest,
  CoreCodexAgentAdapter,
} from './CoreCodexAgentAdapter'
import type {
  CoreCodexManager,
  CoreCodexTurnRequest,
  CoreCodexTurnRun,
} from './CoreCodexManager'

/** Подменяет менеджер, который только запоминает переданный запрос хода. */
function createRecordingManager(): {
  readonly manager: Pick<CoreCodexManager, 'startTurn'>
  readonly requests: CoreCodexTurnRequest[]
} {
  const requests: CoreCodexTurnRequest[] = []
  const manager: Pick<CoreCodexManager, 'startTurn'> = {
    startTurn: (request: CoreCodexTurnRequest): CoreCodexTurnRun => {
      requests.push(request)
      return {
        completion: Promise.resolve({ status: 'succeeded', result: 'ok' }),
        cancel: async () => undefined,
      }
    },
  }

  return { manager, requests }
}

/** Базовый вход адаптера для проверки отображения конфигурации. */
const input: AgentTurnInput = {
  turnId: 'turn',
  providerId: 'agent-1',
  prompt: 'Привет',
  sessionId: 'thread-1',
  config: {},
}

describe('CoreCodexAgentAdapter', () => {
  it('передаёт модели, провайдера и переопределения настроек Codex в менеджер', async () => {
    const { manager, requests } = createRecordingManager()
    const adapter = new CoreCodexAgentAdapter(() => manager)

    await adapter.execute(
      {
        ...input,
        config: {
          model: 'qwen3.5-9b',
          modelProvider: 'lmstudio',
          reasoningEffort: 'low',
          codexConfig: {
            instructions: '',
            web_search: 'disabled',
            'skills.include_instructions': false,
            'features.goals': false,
            project_doc_max_bytes: 0,
            ignored: { nested: true },
          },
        },
      },
      { emit: () => undefined },
    )

    expect(requests).toEqual([
      {
        turnId: 'turn',
        prompt: 'Привет',
        sessionId: 'thread-1',
        agentId: 'agent-1',
        model: 'qwen3.5-9b',
        modelProvider: 'lmstudio',
        reasoningEffort: 'low',
        config: {
          instructions: '',
          web_search: 'disabled',
          'skills.include_instructions': false,
          'features.goals': false,
          project_doc_max_bytes: 0,
        },
        contextWindow: { kind: 'unknown' },
      },
    ])
  })

  it('передаёт индивидуальные настройки агента и не добавляет пустые параметры', async () => {
    const { manager, requests } = createRecordingManager()
    const adapter = new CoreCodexAgentAdapter(
      () => manager,
      (providerId) =>
        providerId === 'agent-1'
          ? {
              model: 'agent-model',
              model_provider: 'polza',
              model_reasoning_effort: 'high',
              model_reasoning_summary: 'concise',
              instructions: 'Будь краток',
              developer_instructions: 'Проверяй факты',
              approval_policy: 'untrusted',
              approvals_reviewer: 'auto_review',
              sandbox_mode: 'read-only',
              service_tier: 'fast',
              web_search: 'disabled',
              features: { goals: false },
              model_providers: { polza: { base_url: 'https://polza.ai' } },
            }
          : undefined,
    )

    await adapter.execute(input, { emit: () => undefined })
    await adapter.execute(
      { ...input, providerId: 'agent-2' },
      { emit: () => undefined },
    )

    expect(requests[0]).toEqual({
      turnId: 'turn',
      prompt: 'Привет',
      sessionId: 'thread-1',
      agentId: 'agent-1',
      model: 'agent-model',
      modelProvider: 'polza',
      reasoningEffort: 'high',
      reasoningSummary: 'concise',
      baseInstructions: 'Будь краток',
      developerInstructions: 'Проверяй факты',
      approvalPolicy: 'untrusted',
      approvalsReviewer: 'auto_review',
      sandbox: 'read-only',
      serviceTier: 'fast',
      threadConfig: {
        web_search: 'disabled',
        features: { goals: false },
      },
      contextWindow: {
        kind: 'external',
        modelProvider: 'polza',
        baseUrl: 'https://polza.ai',
        model: 'agent-model',
      },
    })
    expect(requests[1]).toEqual({
      turnId: 'turn',
      prompt: 'Привет',
      sessionId: 'thread-1',
      agentId: 'agent-2',
      contextWindow: { kind: 'builtin' },
    })
  })

  it('оставляет on-failure в конфигурации треда, потому что app-server его не принимает', async () => {
    const { manager, requests } = createRecordingManager()
    const adapter = new CoreCodexAgentAdapter(
      () => manager,
      () => ({ approval_policy: 'on-failure' }),
    )

    await adapter.execute(input, { emit: () => undefined })

    expect(requests[0]).toEqual({
      turnId: 'turn',
      prompt: 'Привет',
      sessionId: 'thread-1',
      agentId: 'agent-1',
      threadConfig: { approval_policy: 'on-failure' },
      contextWindow: { kind: 'builtin' },
    })
  })

  it('не передаёт переопределения, если codexConfig не является объектом', async () => {
    const { manager, requests } = createRecordingManager()
    const adapter = new CoreCodexAgentAdapter(() => manager)

    await adapter.execute(
      { ...input, config: { codexConfig: 'disabled' } },
      { emit: () => undefined },
    )

    expect(requests).toEqual([
      {
        turnId: 'turn',
        prompt: 'Привет',
        sessionId: 'thread-1',
        agentId: 'agent-1',
        contextWindow: { kind: 'builtin' },
      },
    ])
  })

  it('считает встроенным провайдер openai даже при наличии таблицы model_providers', async () => {
    const { manager, requests } = createRecordingManager()
    const adapter = new CoreCodexAgentAdapter(
      () => manager,
      () => ({
        model: 'gpt-5',
        model_provider: 'openai',
        model_providers: { openai: { base_url: 'https://api.openai.com/v1' } },
      }),
    )

    await adapter.execute(input, { emit: () => undefined })

    expect(requests[0]?.contextWindow).toEqual({ kind: 'builtin' })
  })

  it('передаёт env_key таблицы провайдера для поиска окна внешней модели', async () => {
    const { manager, requests } = createRecordingManager()
    const adapter = new CoreCodexAgentAdapter(
      () => manager,
      () => ({
        model: 'deepseek/deepseek-v4.1-flash-1214',
        model_provider: 'polza',
        model_providers: {
          polza: {
            base_url: 'https://polza.ai/api/v1/',
            env_key: 'POLZA_API_KEY',
          },
        },
      }),
    )

    await adapter.execute(input, { emit: () => undefined })

    expect(requests[0]?.contextWindow).toEqual({
      kind: 'external',
      modelProvider: 'polza',
      baseUrl: 'https://polza.ai/api/v1/',
      envKey: 'POLZA_API_KEY',
      model: 'deepseek/deepseek-v4.1-flash-1214',
    })
  })

  it('берёт провайдера и model_providers из config.toml конфигурации', async () => {
    const { manager, requests } = createRecordingManager()
    const adapter = new CoreCodexAgentAdapter(
      () => manager,
      () => ({}),
      () => ({
        model: 'deepseek/deepseek-v4.1-flash-1214',
        model_provider: 'polza',
        model_providers: {
          polza: {
            base_url: 'https://polza.ai/api/v1/',
            env_key: 'POLZA_API_KEY',
          },
        },
      }),
    )

    await adapter.execute(input, { emit: () => undefined })

    expect(requests[0]?.contextWindow).toEqual({
      kind: 'external',
      modelProvider: 'polza',
      baseUrl: 'https://polza.ai/api/v1/',
      envKey: 'POLZA_API_KEY',
      model: 'deepseek/deepseek-v4.1-flash-1214',
    })
  })

  it('кладёт providerId агента в agentId запроса', () => {
    const request = buildTurnRequest(input, {})
    expect(request.agentId).toBe('agent-1')
  })

  it('передаёт флаг отладки запросов в запрос хода', () => {
    expect(
      buildTurnRequest({ ...input, debugRequests: true }, {}).debugRequests,
    ).toBe(true)
    expect(
      buildTurnRequest({ ...input, debugRequests: false }, {}).debugRequests,
    ).toBe(false)
    expect(buildTurnRequest(input, {})).not.toHaveProperty('debugRequests')
  })

  it('не передаёт agentId при пустом providerId', () => {
    const request = buildTurnRequest({ ...input, providerId: '' }, {})
    expect(request).not.toHaveProperty('agentId')
  })

  it('передаёт имя агента из резолвера в agentName запроса', async () => {
    const { manager, requests } = createRecordingManager()
    const adapter = new CoreCodexAgentAdapter(
      () => manager,
      undefined,
      undefined,
      (providerId) => (providerId === 'agent-1' ? 'Бэкенд-программист' : '   '),
    )

    await adapter.execute(input, { emit: () => undefined })
    await adapter.execute(
      { ...input, providerId: 'agent-2' },
      { emit: () => undefined },
    )

    expect(requests[0]).toMatchObject({
      agentId: 'agent-1',
      agentName: 'Бэкенд-программист',
    })
    expect(requests[1]).not.toHaveProperty('agentName')
  })

  it('не передаёт пустое имя агента', () => {
    expect(buildTurnRequest(input, {}, undefined, '  ')).not.toHaveProperty(
      'agentName',
    )
    expect(buildTurnRequest(input, {}, undefined, 'ИИ-Агент').agentName).toBe(
      'ИИ-Агент',
    )
  })
})
