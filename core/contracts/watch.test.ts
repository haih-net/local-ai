import { parsePluginManifest } from './manifest'
import { matchesPluginWatch } from './watch'

/** Создаёт манифест с двумя правилами исключения для проверки наблюдения. */
const manifest = parsePluginManifest({
  schemaVersion: 1,
  id: 'watch-test',
  name: 'Watch test',
  version: '1.0.0',
  dependencies: [],
  server: './server/index.ts',
  watch: {
    include: ['server'],
    ignore: ['**/*.test.*', '**/generated/**'],
  },
})

describe('matchesPluginWatch', () => {
  it('разрешает перезагрузку при изменении исходника в include', () => {
    expect(matchesPluginWatch(manifest, 'server/runtime.ts')).toBe(true)
  })

  it('исключает тесты и сгенерированные файлы', () => {
    expect(matchesPluginWatch(manifest, 'server/runtime.test.ts')).toBe(false)
    expect(matchesPluginWatch(manifest, 'server/generated/schema.ts')).toBe(
      false,
    )
  })

  it('не реагирует на каталоги вне include, но всегда принимает манифест', () => {
    expect(matchesPluginWatch(manifest, 'front/index.ts')).toBe(false)
    expect(matchesPluginWatch(manifest, 'plugin.json')).toBe(true)
  })
})
