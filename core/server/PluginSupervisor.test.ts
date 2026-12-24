// @vitest-environment node

import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { AgentRegistry } from '../agents/AgentRegistry'
import type { AgentAdapter } from '../agents/contracts'
import { discoverServerPlugins } from './discoverServerPlugins'
import { PluginSupervisor } from './PluginSupervisor'

/** Ждёт наблюдаемое состояние supervisor с ограничением времени теста. */
const waitForStatus = async (
  supervisor: PluginSupervisor,
  pluginId: string,
  status: string,
): Promise<void> => {
  const deadline = Date.now() + 5_000

  while (Date.now() < deadline) {
    if (
      supervisor.list().find((plugin) => plugin.id === pluginId)?.status ===
      status
    ) {
      return
    }

    await new Promise((resolve) => setTimeout(resolve, 20))
  }

  throw new Error(`Плагин ${pluginId} не перешёл в состояние ${status}`)
}

/** Записывает минимальный серверный плагин во временный каталог. */
const createPlugin = async (
  root: string,
  id: string,
  source: string,
): Promise<void> => {
  const directory = join(root, id)
  await mkdir(directory, { recursive: true })
  await writeFile(
    join(directory, 'plugin.json'),
    JSON.stringify({
      schemaVersion: 1,
      id,
      name: id,
      version: '1.0.0',
      dependencies: [],
      server: './index.mjs',
    }),
  )
  await writeFile(join(directory, 'index.mjs'), source)
}

/** Возвращает зарегистрированный адаптер или явно сообщает об ошибке теста. */
const requireAdapter = (registry: AgentRegistry, id: string): AgentAdapter => {
  const adapter = registry.getAdapter(id)
  if (adapter === undefined) {
    throw new Error(`Адаптер ${id} не зарегистрирован`)
  }
  return adapter
}

describe('PluginSupervisor', () => {
  it('вызывает команду работающего плагина через границу worker', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-plugin-'))
    await createPlugin(
      root,
      'echo',
      `export default {
        id: 'echo',
        activate({ registerCommand }) {
          registerCommand('echo', (input) => ({ received: input }))
        },
      }`,
    )
    const catalog = await discoverServerPlugins(root)
    const supervisor = new PluginSupervisor(catalog.plugins, catalog.issues)

    try {
      await Promise.all([supervisor.start('echo')])
      const result = await supervisor.call('echo', 'echo', 'hello')

      expect(result).toEqual({ received: 'hello' })
      expect(supervisor.list()[0]).toMatchObject({
        id: 'echo',
        status: 'ready',
        commands: ['echo'],
      })
    } finally {
      await supervisor.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('исполняет адаптер worker, публикует его провайдера и передаёт отмену', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-agent-plugin-'))
    await createPlugin(
      root,
      'agent',
      `const capabilities = {
        continuation: false,
        cancellation: true,
        toolCalls: false,
        approvals: false,
        userInput: false,
      }
      export default {
        id: 'agent',
        activate({ registerAgentAdapter, registerAgentProvider }) {
          registerAgentProvider({
            id: 'worker-provider',
            title: 'Worker provider',
            description: 'Тестовый worker-провайдер',
            adapterId: 'worker-agent',
            capabilities,
            configFields: [],
          })
          registerAgentAdapter({
            id: 'worker-agent',
            capabilities,
            async execute(_input, context) {
              context.emit({ type: 'assistant_delta', text: 'начало' })
              let resolveCompletion
              const completion = new Promise((resolve) => {
                resolveCompletion = resolve
              })
              return {
                completion,
                cancel: async () => {
                  context.emit({ type: 'progress', message: 'остановка' })
                  resolveCompletion({ status: 'cancelled' })
                },
                respond: async () => {},
              }
            },
          })
        },
      }`,
    )
    const registry = new AgentRegistry()
    const catalog = await discoverServerPlugins(root)
    const supervisor = new PluginSupervisor(catalog.plugins, catalog.issues, {
      agentRegistry: registry,
    })

    try {
      await supervisor.start('agent')
      expect(registry.getProvider('worker-provider')).toMatchObject({
        available: true,
      })
      const adapter = requireAdapter(registry, 'worker-agent')
      const events: string[] = []
      const handle = await adapter.execute(
        {
          turnId: 'turn-1',
          providerId: 'worker-provider',
          prompt: 'Проверь',
          config: {},
        },
        { emit: (event) => events.push(event.type) },
      )

      await handle.cancel()

      expect(await handle.completion).toEqual({ status: 'cancelled' })
      expect(events).toEqual(['assistant_delta', 'progress'])
    } finally {
      await supervisor.close()
      await rm(root, { recursive: true, force: true })
    }
    expect(registry.getProvider('worker-provider')).toBeUndefined()
  })

  it('завершает активный ход ошибкой при падении worker, сохраняя реестр ядра', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-crashing-agent-'))
    await createPlugin(
      root,
      'crashing-agent',
      `const capabilities = {
        continuation: false,
        cancellation: false,
        toolCalls: false,
        approvals: false,
        userInput: false,
      }
      export default {
        id: 'crashing-agent',
        activate({ registerAgentAdapter }) {
          registerAgentAdapter({
            id: 'crashing-adapter',
            capabilities,
            async execute() {
              setTimeout(() => process.exit(9), 30)
              return {
                completion: new Promise(() => {}),
                cancel: async () => {},
                respond: async () => {},
              }
            },
          })
        },
      }`,
    )
    const registry = new AgentRegistry()
    const catalog = await discoverServerPlugins(root)
    const supervisor = new PluginSupervisor(catalog.plugins, catalog.issues, {
      agentRegistry: registry,
    })

    try {
      await supervisor.start('crashing-agent')
      const adapter = requireAdapter(registry, 'crashing-adapter')
      const handle = await adapter.execute(
        {
          turnId: 'turn-1',
          providerId: 'missing',
          prompt: 'Упади',
          config: {},
        },
        { emit: () => undefined },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'adapter_error' },
      })
      await waitForStatus(supervisor, 'crashing-agent', 'failed')
      expect(registry.getAdapter('crashing-adapter')).toBeUndefined()
    } finally {
      await supervisor.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('сохраняет ядро и здоровый плагин после падения соседнего worker', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-plugins-'))
    await createPlugin(
      root,
      'healthy',
      `export default {
        id: 'healthy',
        activate({ registerCommand }) {
          registerCommand('ping', () => 'pong')
        },
      }`,
    )
    await createPlugin(
      root,
      'failing',
      `export default {
        id: 'failing',
        activate() { throw new Error('активация упала') },
      }`,
    )
    await createPlugin(
      root,
      'crashing',
      `export default {
        id: 'crashing',
        activate() { setTimeout(() => process.exit(7), 20) },
      }`,
    )
    const catalog = await discoverServerPlugins(root)
    const supervisor = new PluginSupervisor(catalog.plugins, catalog.issues)

    try {
      await Promise.all([
        supervisor.start('healthy'),
        supervisor.start('failing'),
        supervisor.start('crashing'),
      ])
      await waitForStatus(supervisor, 'failing', 'failed')
      await waitForStatus(supervisor, 'crashing', 'failed')

      expect(await supervisor.call('healthy', 'ping', null)).toBe('pong')
      expect(
        supervisor.list().find((plugin) => plugin.id === 'healthy')?.status,
      ).toBe('ready')
    } finally {
      await supervisor.close()
      await rm(root, { recursive: true, force: true })
    }
  })
})
