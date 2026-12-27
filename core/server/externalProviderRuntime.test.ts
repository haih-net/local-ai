// @vitest-environment node

import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

import { AgentActivityBus } from '../agents/AgentActivityBus'
import { AgentMessageRuntime } from '../agents/AgentMessageRuntime'
import { AgentRegistry } from '../agents/AgentRegistry'
import { getProviderCatalog } from '../agents/providerCatalog'
import { ServerPluginRuntime } from './ServerPluginRuntime'

/** Каталог установленных плагинов репозитория — в нём живёт worker provider-openai. */
const PLUGINS_ROOT = resolve(
  fileURLToPath(new URL('../../plugins', import.meta.url)),
)

/** Собирает реестр провайдеров так же, как это делает ядро при старте. */
function createRegistry(): AgentRegistry {
  const registry = new AgentRegistry()
  for (const provider of getProviderCatalog()) {
    registry.registerProvider(provider)
  }
  return registry
}

/** Запускает локальную HTTP-подмену OpenAI-совместимого провайдера. */
async function startFakeProvider(
  onRequest?: (headers: Readonly<Record<string, string | undefined>>) => void,
): Promise<{ readonly baseUrl: string; readonly close: () => Promise<void> }> {
  const server: Server = createServer(async (request, response) => {
    onRequest?.({
      authorization: request.headers.authorization,
    })
    for await (const chunk of request) {
      void chunk
    }
    response.writeHead(200, { 'content-type': 'text/event-stream' })
    response.end(
      [
        'data: {"choices":[{"delta":{"content":"Ответ"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":" модели"},"finish_reason":null}]}\n\n',
        'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
        'data: [DONE]\n\n',
      ].join(''),
    )
  })

  await new Promise<void>((resolveListen) =>
    server.listen(0, '127.0.0.1', resolveListen),
  )
  const address = server.address() as AddressInfo

  return {
    baseUrl: `http://127.0.0.1:${String(address.port)}/v1`,
    close: () =>
      new Promise<void>((resolveClose, rejectClose) => {
        server.closeAllConnections()
        server.close((error) =>
          error === undefined ? resolveClose() : rejectClose(error),
        )
      }),
  }
}

/** Ждёт, пока worker-плагин зарегистрирует адаптер внешнего провайдера. */
async function waitForProvider(
  registry: AgentRegistry,
  providerId: string,
): Promise<void> {
  const deadline = Date.now() + 15_000

  while (Date.now() < deadline) {
    if (registry.getProvider(providerId)?.available === true) {
      return
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 50))
  }

  throw new Error(`Провайдер ${providerId} не стал доступен`)
}

describe('внешние провайдеры в общем runtime', () => {
  it('исполняет сообщение внешнего провайдера через общий runtime и общие возможности', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-test-key')
    const registry = createRegistry()
    const pluginRuntime = new ServerPluginRuntime(PLUGINS_ROOT, {
      watchFiles: false,
      agentRegistry: registry,
    })

    const messageRuntime = new AgentMessageRuntime({
      registry,
      activity: new AgentActivityBus(),
    })

    let authorization: string | undefined
    const provider = await startFakeProvider((headers) => {
      authorization = headers.authorization
    })

    try {
      await pluginRuntime.start()
      await waitForProvider(registry, 'openrouter')

      const openrouter = registry.getProvider('openrouter')

      expect(openrouter).toMatchObject({
        id: 'openrouter',
        available: true,
        capabilities: {
          cancellation: true,
          toolCalls: false,
          continuation: false,
          approvals: false,
          userInput: false,
        },
      })

      const reply = await messageRuntime.send({
        providerId: 'openrouter',
        message: 'Привет',
        config: { model: 'test-model', baseUrl: provider.baseUrl },
      })

      expect(reply).toMatchObject({
        status: 'succeeded',
        content: 'Ответ модели',
        providerId: 'openrouter',
      })
      expect(authorization).toBe('Bearer sk-test-key')
    } finally {
      await messageRuntime.close()
      await pluginRuntime.close()
      await provider.close()
      vi.unstubAllEnvs()
    }
  }, 30_000)

  it('отклоняет секретное поле в конфигурации сообщения и не раскрывает ключ', async () => {
    const registry = createRegistry()
    const pluginRuntime = new ServerPluginRuntime(PLUGINS_ROOT, {
      watchFiles: false,
      agentRegistry: registry,
    })

    const messageRuntime = new AgentMessageRuntime({
      registry,
      activity: new AgentActivityBus(),
    })

    const provider = await startFakeProvider()

    try {
      await pluginRuntime.start()
      await waitForProvider(registry, 'openrouter')

      const reply = await messageRuntime.send({
        providerId: 'openrouter',
        message: 'Привет',
        config: {
          model: 'test-model',
          baseUrl: provider.baseUrl,
          apiKey: 'sk-secret-value',
        },
      })

      expect(reply).toMatchObject({
        status: 'failed',
        error: { code: 'validation' },
      })
      if (reply.status === 'failed') {
        expect(reply.error.message).toContain('apiKey')
      }
      expect(JSON.stringify(reply)).not.toContain('sk-secret-value')
    } finally {
      await messageRuntime.close()
      await pluginRuntime.close()
      await provider.close()
      vi.unstubAllEnvs()
    }
  }, 30_000)
})
