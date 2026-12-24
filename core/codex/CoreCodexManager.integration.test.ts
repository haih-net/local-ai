import { readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parseAgentConfigText } from '../agents/agentConfig'
import type { AgentAdapterEvent } from '../agents/contracts'
import {
  ProviderModelService,
  resolveProviderModelContextWindow,
} from '../agents/ProviderModelService'
import { buildTurnRequest } from './CoreCodexAgentAdapter'
import { CoreCodexManager } from './CoreCodexManager'

/** Интеграция включается только явно: тест обращается к модели из системного профиля. */
const integrationEnabled = process.env.LOCAL_AI_CODEX_INTEGRATION === '1'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

type TokenUsageEvent = Extract<AgentAdapterEvent, { type: 'token_usage' }>

/** Достаёт идентификатор треда из первого события смены сессии. */
function findSessionId(
  events: readonly AgentAdapterEvent[],
): string | undefined {
  for (const event of events) {
    if (event.type === 'session_changed') {
      return event.sessionId
    }
  }
  return undefined
}

/** Отбирает события расхода токенов из потока адаптера. */
function tokenUsageEvents(
  events: readonly AgentAdapterEvent[],
): readonly TokenUsageEvent[] {
  return events.filter(
    (event): event is TokenUsageEvent => event.type === 'token_usage',
  )
}

describe.skipIf(!integrationEnabled)(
  'CoreCodexManager с установленным Codex CLI и системным профилем',
  () => {
    it('выполняет shell-команду в системном профиле, продолжает тред и отдаёт token_usage', async () => {
      const marker = `LOCAL_AI_SYSTEM_PROFILE_${Date.now()}`
      const profile = parseAgentConfigText(
        await readFile(join(repoRoot, '.codex', 'config.toml'), 'utf8'),
      )

      const providerModelService = new ProviderModelService()
      const manager = new CoreCodexManager({
        ...(process.env.LOCAL_AI_CODEX_BIN === undefined
          ? {}
          : { binary: process.env.LOCAL_AI_CODEX_BIN }),
        homeDirectory: join(repoRoot, '.codex'),
        workingDirectory: repoRoot,
        resolveModelContextWindow: (request) =>
          resolveProviderModelContextWindow(providerModelService, {
            baseUrl: request.baseUrl,
            ...(request.envKey === undefined ? {} : { envKey: request.envKey }),
            ...(request.model === undefined ? {} : { model: request.model }),
          }),
      })

      await manager.start()

      try {
        const firstEvents: AgentAdapterEvent[] = []
        const first = manager.startTurn(
          buildTurnRequest(
            {
              turnId: 'integration-1',
              providerId: 'core-codex',
              prompt: `Обязательно выполни shell-команду \`echo ${marker}\` через инструмент и верни её вывод. Не отвечай, пока не увидишь вывод команды.`,
              config: {},
            },
            {},
            profile,
          ),
          (event) => firstEvents.push(event),
        )

        const firstResult = await first.completion
        expect(firstResult).toMatchObject({ status: 'succeeded' })
        if (firstResult.status !== 'succeeded') {
          return
        }

        const sessionId = findSessionId(firstEvents)
        expect(sessionId).toBeDefined()
        expect(firstEvents).toContainEqual(
          expect.objectContaining({
            type: 'tool_call',
            name: 'shell',
          }),
        )
        expect(
          firstEvents.some(
            (event) =>
              event.type === 'tool_result' &&
              event.isError === false &&
              JSON.stringify(event.output).includes(marker),
          ),
        ).toBe(true)
        expect(firstResult.result ?? '').toContain(marker)

        const firstTokens = tokenUsageEvents(firstEvents)
        expect(firstTokens.length).toBeGreaterThan(0)
        const lastFirstToken = firstTokens.at(-1)
        expect(lastFirstToken?.turn.totalTokens).toBeGreaterThan(0)
        expect(lastFirstToken?.step?.inputTokens).toBeGreaterThan(0)
        expect(lastFirstToken?.context.tokens).toBeGreaterThan(0)
        expect(lastFirstToken?.context.estimated).toBe(false)
        expect(lastFirstToken?.context.window).not.toBe(258400)

        const lastTokenIndex = firstEvents.reduce(
          (last, event, index) => (event.type === 'token_usage' ? index : last),
          -1,
        )

        const completedIndex = firstEvents.findIndex(
          (event) => event.type === 'turn_completed',
        )

        expect(completedIndex).toBeGreaterThan(lastTokenIndex)

        const secondEvents: AgentAdapterEvent[] = []
        const second = manager.startTurn(
          buildTurnRequest(
            {
              turnId: 'integration-2',
              providerId: 'core-codex',
              prompt: `Продолжаем. Повтори строку, которую вывела команда, без вызова инструментов.`,
              ...(sessionId === undefined ? {} : { sessionId }),
              config: {},
            },
            {},
            profile,
          ),
          (event) => secondEvents.push(event),
        )

        const secondResult = await second.completion
        expect(secondResult).toMatchObject({ status: 'succeeded' })
        expect(findSessionId(secondEvents)).toBe(sessionId)
        expect(tokenUsageEvents(secondEvents).length).toBeGreaterThan(0)
      } finally {
        await manager.close()
      }
    }, 180_000)
  },
)
