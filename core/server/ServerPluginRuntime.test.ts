// @vitest-environment node

import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { ServerPluginRuntime } from './ServerPluginRuntime'

/** Ждёт, пока команда перезагруженного плагина вернёт ожидаемое значение. */
const waitForCommand = async (
  runtime: ServerPluginRuntime,
  expected: string,
): Promise<void> => {
  const deadline = Date.now() + 5_000

  while (Date.now() < deadline) {
    try {
      if (
        (await runtime.supervisor.call('hot', 'version', null)) === expected
      ) {
        return
      }
    } catch {
      // Во время замены worker команда временно недоступна.
    }

    await new Promise((resolve) => setTimeout(resolve, 25))
  }

  throw new Error(`Плагин не вернул версию ${expected}`)
}

/** Создаёт модуль плагина, возвращающий указанную строку версии. */
const createPluginSource = (version: string): string => `export default {
  id: 'hot',
  activate({ registerCommand }) {
    registerCommand('version', () => '${version}')
  },
}`

describe('ServerPluginRuntime', () => {
  it('перезапускает worker только для разрешённого источника и игнорирует тесты', async () => {
    const root = await mkdtemp(join(tmpdir(), 'local-ai-watch-'))
    const pluginRoot = join(root, 'hot')
    const serverRoot = join(pluginRoot, 'server')
    const sourcePath = join(serverRoot, 'index.mjs')
    await mkdir(serverRoot, { recursive: true })
    await writeFile(
      join(pluginRoot, 'plugin.json'),
      JSON.stringify({
        schemaVersion: 1,
        id: 'hot',
        name: 'Hot plugin',
        version: '1.0.0',
        dependencies: [],
        server: './server/index.mjs',
        watch: { include: ['server'], ignore: ['**/*.test.*'] },
      }),
    )
    await writeFile(sourcePath, createPluginSource('one'))
    const runtime = new ServerPluginRuntime(root, {
      reloadDelayMs: 20,
      watchFiles: true,
    })

    try {
      await runtime.start()
      await waitForCommand(runtime, 'one')
      await writeFile(join(serverRoot, 'index.test.ts'), 'изменение теста')
      await new Promise((resolve) => setTimeout(resolve, 80))
      expect(await runtime.supervisor.call('hot', 'version', null)).toBe('one')

      await writeFile(sourcePath, createPluginSource('two'))
      await waitForCommand(runtime, 'two')
    } finally {
      await runtime.close()
      await rm(root, { recursive: true, force: true })
    }
  })
})
