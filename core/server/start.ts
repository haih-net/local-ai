import { createCoreServer, type RunningCoreServer } from './createCoreServer'
import { loadEnvironment } from './environment'

loadEnvironment()

const port = Number(process.env.PORT ?? 3000)
const codexBinary = process.env.LOCAL_AI_CODEX_BIN?.trim()
const server = await createCoreServer({
  port,
  frontend: process.env.NODE_ENV === 'production' ? 'static' : 'vite',
  ...(codexBinary === undefined ? {} : { codex: { binary: codexBinary } }),
})

let isStopping = false

/** Останавливает HTTP, WebSocket, Apollo и worker-плагины по сигналу завершения. */
const shutdown = async (
  runningServer: RunningCoreServer,
  signal: string,
): Promise<void> => {
  if (isStopping) {
    return
  }

  isStopping = true
  console.warn(`Получен ${signal}, останавливаю ядро Local AI`)

  try {
    await runningServer.close()
  } catch (error) {
    console.error('Ошибка остановки ядра Local AI', error)
    process.exitCode = 1
  }
}

process.on('SIGINT', () => void shutdown(server, 'SIGINT'))
process.on('SIGTERM', () => void shutdown(server, 'SIGTERM'))
console.warn(`Local AI доступен: ${server.url}`)
