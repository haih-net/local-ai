// @vitest-environment node

import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { loadEnvironment } from './environment'

/** Создаёт временный каталог с файлами окружения. */
async function createEnvironmentFiles(
  files: Readonly<Record<string, string>>,
): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'local-ai-env-'))

  for (const [filename, content] of Object.entries(files)) {
    await writeFile(join(directory, filename), content)
  }

  return directory
}

describe('loadEnvironment', () => {
  it('загружает общий .env и переопределяет его файлом .env.dev', async () => {
    const directory = await createEnvironmentFiles({
      '.env': 'SHARED=base\nPORT=3000\n',
      '.env.dev': 'SHARED=development\nDEV_ONLY=yes\n',
    })

    const target: NodeJS.ProcessEnv = {}

    try {
      loadEnvironment({
        cwd: directory,
        nodeEnvironment: 'development',
        target,
      })

      expect(target).toEqual({
        SHARED: 'development',
        PORT: '3000',
        DEV_ONLY: 'yes',
      })
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('загружает .env.prod для production', async () => {
    const directory = await createEnvironmentFiles({
      '.env': 'SHARED=base\n',
      '.env.prod': 'SHARED=production\n',
    })

    const target: NodeJS.ProcessEnv = {}

    try {
      loadEnvironment({
        cwd: directory,
        nodeEnvironment: 'production',
        target,
      })

      expect(target.SHARED).toBe('production')
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('сохраняет переменные, заданные процессом запуска', async () => {
    const directory = await createEnvironmentFiles({
      '.env': 'POLZA_API_KEY=from-file\n',
      '.env.dev': 'POLZA_API_KEY=from-development\n',
    })

    const target: NodeJS.ProcessEnv = { POLZA_API_KEY: 'from-process' }

    try {
      loadEnvironment({
        cwd: directory,
        nodeEnvironment: 'development',
        target,
      })

      expect(target.POLZA_API_KEY).toBe('from-process')
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
