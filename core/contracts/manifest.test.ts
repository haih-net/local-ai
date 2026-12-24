import { parsePluginManifest } from './manifest'

/** Возвращает минимальный корректный манифест для изменения в тесте. */
const createManifest = (overrides: Record<string, unknown> = {}) => ({
  schemaVersion: 1,
  id: 'test-plugin',
  name: 'Test plugin',
  version: '1.0.0',
  dependencies: [],
  front: './front/index.ts',
  ...overrides,
})

describe('parsePluginManifest', () => {
  it('принимает относительный манифест с правилами наблюдения', () => {
    const manifest = parsePluginManifest({
      ...createManifest(),
      watch: { include: ['front'], ignore: ['**/*.test.*'] },
    })

    expect(manifest.id).toBe('test-plugin')
    expect(manifest.watch?.ignore).toEqual(['**/*.test.*'])
  })

  it('отклоняет выход из папки плагина через путь точки входа', () => {
    expect(() =>
      parsePluginManifest(createManifest({ front: '../main.ts' })),
    ).toThrow('относительный путь внутри плагина')
  })

  it('отклоняет плагин без серверной и фронтовой частей', () => {
    expect(() =>
      parsePluginManifest(
        createManifest({ front: undefined, server: undefined }),
      ),
    ).toThrow('хотя бы одну часть')
  })
})
