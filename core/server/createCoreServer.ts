import { ApolloServer } from '@apollo/server'
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer'
import { expressMiddleware } from '@as-integrations/express5'
import express from 'express'
import { useServer as startGraphqlWebsocketServer } from 'graphql-ws/use/ws'
import { createServer } from 'node:http'
import type { IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join, resolve } from 'node:path'
import type { Duplex } from 'node:stream'
import type { Knex } from 'knex'
import type { ViteDevServer } from 'vite'
import { WebSocketServer } from 'ws'

import { AgentActivityBus } from '../agents/AgentActivityBus'
import { AgentConfigService } from '../agents/AgentConfigService'
import { AgentMessageRuntime } from '../agents/AgentMessageRuntime'
import { AgentProviderPool } from '../agents/AgentProviderPool'
import { AgentRegistry } from '../agents/AgentRegistry'
import { AgentService } from '../agents/AgentService'
import { DesktopShortcutService } from '../agents/DesktopShortcutService'
import { AgentTaskRuntime } from '../agents/AgentTaskRuntime'
import {
  ProviderModelService,
  resolveProviderModelContextWindow,
} from '../agents/ProviderModelService'
import { getProviderCatalog } from '../agents/providerCatalog'
import { FileAgentTaskStore, MemoryAgentTaskStore } from '../agents/TaskStore'
import { resolveConfigurationPaths } from '../agents/agentPaths'
import { CoreCodexAgentAdapter } from '../codex/CoreCodexAgentAdapter'
import { startRolloutTraceRetention } from '../codex/rolloutTraceRetention'
import {
  createAgentInvocationStreamHandler,
  createAgentMessageStreamHandler,
} from './agentMessageApi'
import { getDatabase, migrateDatabase } from './database'
import { createImagesMiddleware } from './images/createImagesMiddleware'
import { createCoreSchema } from './schema'
import { createTechRouter } from './tech/createTechRouter'
import { ServerPluginRuntime } from './ServerPluginRuntime'

interface CoreServerOptions {
  readonly host?: string
  readonly port?: number
  readonly pluginsRoot?: string
  readonly watchPlugins?: boolean
  readonly dataDir?: string
  readonly frontend?: 'vite' | 'static'
  readonly staticRoot?: string
  /** Корень проекта для расчёта путей агентов по умолчанию. */
  readonly rootDirectory?: string
  /** Готовое подключение к БД для тестов и встраивания. */
  readonly database?: Knex
  readonly codex?: {
    readonly binary?: string
    readonly environment?: NodeJS.ProcessEnv
  }
}

/** Запущенный сервер ядра с единым HTTP/WebSocket GraphQL-эндпоинтом. */
export interface RunningCoreServer {
  readonly close: () => Promise<void>
  readonly url: string
  readonly websocketUrl: string
}

/** Запускает Apollo Server с Pothos-схемой и изолированным runtime серверных плагинов. */
export const createCoreServer = async (
  options: CoreServerOptions = {},
): Promise<RunningCoreServer> => {
  const host = options.host ?? '127.0.0.1'
  const port = options.port ?? 3000
  const rootDirectory = options.rootDirectory ?? process.cwd()
  const agentRegistry = new AgentRegistry()

  for (const provider of getProviderCatalog()) {
    agentRegistry.registerProvider(provider)
  }
  const runtime = new ServerPluginRuntime(options.pluginsRoot, {
    watchFiles: options.watchPlugins ?? true,
    agentRegistry,
  })

  const database = options.database ?? getDatabase()
  await migrateDatabase(database)
  const agentConfigService = new AgentConfigService({
    database,
    rootDirectory,
  })

  const agentService = new AgentService({
    database,
    rootDirectory,
    configService: agentConfigService,
  })

  await agentService.migrateLegacyConfigs()
  const providerModelService = new ProviderModelService()
  const desktopShortcutService = new DesktopShortcutService({
    database,
    agentService,
  })

  const agentProviderPool = new AgentProviderPool({
    registry: agentRegistry,
    rootDirectory,
    resolveModelContextWindow: (request) =>
      resolveProviderModelContextWindow(providerModelService, {
        baseUrl: request.baseUrl,
        ...(request.envKey === undefined ? {} : { envKey: request.envKey }),
        ...(request.model === undefined ? {} : { model: request.model }),
      }),
    ...(options.codex === undefined ? {} : { codex: options.codex }),
  })

  agentRegistry.registerAdapter(
    new CoreCodexAgentAdapter(
      (providerId) => agentProviderPool.managerFor(providerId),
      (providerId) => agentProviderPool.settingsFor(providerId),
      (providerId) => agentProviderPool.profileFor(providerId),
      (providerId) => agentProviderPool.nameFor(providerId),
    ),
  )

  const activityBus = new AgentActivityBus()
  let agentRuntime = new AgentTaskRuntime({
    registry: agentRegistry,
    activity: activityBus,
    store:
      options.dataDir === undefined
        ? new MemoryAgentTaskStore()
        : new FileAgentTaskStore(join(options.dataDir, 'agents', 'state.json')),
  })

  await runtime.start()
  try {
    await agentRuntime.start()
  } catch (error) {
    console.error(
      'Не удалось загрузить состояние задач; runtime запущен с пустым снимком',
      error,
    )
    agentRuntime = new AgentTaskRuntime({
      registry: agentRegistry,
      activity: activityBus,
    })
    await agentRuntime.start()
  }
  const configurations = await agentConfigService.list()
  agentProviderPool.sync(
    await agentService.list(),
    configurations,
    await agentConfigService.documents(configurations),
  )

  const messageRuntime = new AgentMessageRuntime({
    registry: agentRegistry,
    activity: activityBus,
  })

  const stopRolloutTraceRetention = startRolloutTraceRetention({
    listHomeDirectories: async () =>
      (await agentConfigService.list()).map(
        (configuration) =>
          resolveConfigurationPaths(rootDirectory, configuration).home,
      ),
  })

  const unsubscribeTaskActivity = agentRuntime.subscribeToEvents((event) => {
    const task = agentRuntime.getTask(event.taskId)
    activityBus.publish({
      source: 'task',
      type: 'task.event',
      ...(task === undefined ? {} : { providerId: task.providerId }),
      taskId: event.taskId,
      ...(event.turnId === undefined ? {} : { turnId: event.turnId }),
      payload: { eventType: event.type, payload: event.payload },
    })
  })

  const app = express()
  const httpServer = createServer(app)
  const schema = createCoreSchema({
    supervisor: runtime.supervisor,
    agentRuntime,
    agentMessageRuntime: messageRuntime,
    agentActivityBus: activityBus,
    agentService,
    agentConfigService,
    agentProviderPool,
    providerModelService,
    desktopShortcutService,
  })

  const graphqlPath = '/api/graphql'
  const websocketServer = new WebSocketServer({ noServer: true })

  /** Передаёт WebSocket-апгрейд GraphQL-эндпоинта и не трогает апгрейды остальных путей. */
  const handleGraphqlUpgrade = (
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ): void => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost')
    if (pathname !== graphqlPath) {
      return
    }
    websocketServer.handleUpgrade(request, socket, head, (client) => {
      websocketServer.emit('connection', client, request)
    })
  }

  httpServer.on('upgrade', handleGraphqlUpgrade)

  const websocketCleanup = startGraphqlWebsocketServer(
    { schema },
    websocketServer,
  )

  const apollo = new ApolloServer({
    schema,
    plugins: [
      ApolloServerPluginDrainHttpServer({ httpServer }),
      {
        serverWillStart: async () => ({
          drainServer: async () => websocketCleanup.dispose(),
        }),
      },
      {
        serverWillStart: async () => ({
          drainServer: async () => {
            stopRolloutTraceRetention()
            unsubscribeTaskActivity()
            await messageRuntime.close()
            await agentRuntime.close()
            await agentProviderPool.close()
            await runtime.close()
            await database.destroy()
          },
        }),
      },
    ],
  })

  await apollo.start()
  app.get('/health', (_request, response) => {
    response.json({ status: 'ok' })
  })
  app.use('/images', createImagesMiddleware({ rootDirectory }))
  app.use('/tech', createTechRouter({ rootDirectory }))
  app.use(graphqlPath, express.json(), expressMiddleware(apollo))
  app.post(
    '/agents/stream',
    express.json({ limit: '128kb' }),
    createAgentMessageStreamHandler(messageRuntime, agentService),
  )
  app.get(
    '/agents/invocations/:invocationId/stream',
    createAgentInvocationStreamHandler(messageRuntime),
  )

  await new Promise<void>((resolveListen, rejectListen) => {
    const onError = (error: Error): void => rejectListen(error)
    httpServer.once('error', onError)
    httpServer.listen(port, host, () => {
      httpServer.off('error', onError)
      resolveListen()
    })
  })

  const listeningAddress = httpServer.address() as AddressInfo
  const listeningPort = listeningAddress.port
  const address = `http://${host}:${listeningPort}`

  let vite: ViteDevServer | undefined
  if (options.frontend === 'vite') {
    try {
      const { createServer: createViteServer } = await import('vite')
      vite = await createViteServer({
        cacheDir: resolve('node_modules/.vite', `port-${port}`),
        server: {
          middlewareMode: true,
          port: listeningPort,
          ws: {
            server: httpServer,
            port: listeningPort,
            clientPort: listeningPort,
          },
        },
        appType: 'spa',
      })
      app.use(vite.middlewares)
    } catch (error) {
      console.error(
        'Не удалось запустить Vite; ядро продолжит работу без интерфейса',
        error,
      )
    }
  } else if (options.frontend === 'static') {
    const staticRoot = options.staticRoot ?? resolve('dist')
    app.use(express.static(staticRoot))
    app.get('/{*splat}', (_request, response) => {
      response.sendFile(join(staticRoot, 'index.html'))
    })
  }

  return {
    url: address,
    websocketUrl: `ws://${host}:${listeningPort}${graphqlPath}`,
    close: async () => {
      await vite?.close()
      await apollo.stop()

      if (httpServer.listening) {
        await new Promise<void>((resolveClose, rejectClose) => {
          httpServer.close((error) => {
            if (error === undefined) {
              resolveClose()
            } else {
              rejectClose(error)
            }
          })
        })
      }
    },
  }
}
