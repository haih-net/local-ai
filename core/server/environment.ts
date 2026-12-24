import { resolve } from 'node:path'

import { config, populate } from 'dotenv'

/** Настройки загрузки окружения для запуска сервера. */
export interface LoadEnvironmentOptions {
  readonly cwd?: string
  readonly nodeEnvironment?: string
  readonly target?: NodeJS.ProcessEnv
}

/** Загружает общий `.env` и профиль окружения, не переопределяя переменные процесса. */
export function loadEnvironment(options: LoadEnvironmentOptions = {}): void {
  const cwd = options.cwd ?? process.cwd()
  const nodeEnvironment = options.nodeEnvironment ?? process.env.NODE_ENV
  const profile =
    nodeEnvironment === 'development'
      ? '.env.dev'
      : nodeEnvironment === 'production'
        ? '.env.prod'
        : undefined

  const fileEnvironment: Record<string, string> = {}

  for (const filename of [
    '.env',
    ...(profile === undefined ? [] : [profile]),
  ]) {
    config({
      path: resolve(cwd, filename),
      processEnv: fileEnvironment,
      override: true,
      quiet: true,
    })
  }

  populate(options.target ?? process.env, fileEnvironment)
}
