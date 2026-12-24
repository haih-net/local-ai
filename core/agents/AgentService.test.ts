// @vitest-environment node

import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Knex } from 'knex'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AgentConfigService } from './AgentConfigService'
import { AgentService } from './AgentService'
import { defaultAgentConfigText } from './agentConfigSchema'
import { createDatabase, migrateDatabase } from '../server/database'

let rootDirectory: string
let database: Knex
let configService: AgentConfigService
let service: AgentService

beforeEach(async () => {
  rootDirectory = await mkdtemp(join(tmpdir(), 'local-ai-agents-'))
  vi.stubEnv('DATABASE_CLIENT', 'sqlite')
  vi.stubEnv('DATABASE_FILENAME', ':memory:')
  database = createDatabase()
  await migrateDatabase(database)
  let configCounter = 0
  configService = new AgentConfigService({
    database,
    rootDirectory,
    createId: () => `config-${(configCounter += 1)}`,
    now: () => new Date('2026-12-26T12:00:00.000Z'),
  })
  let counter = 0
  service = new AgentService({
    database,
    rootDirectory,
    configService,
    createId: () => `agent-${(counter += 1)}`,
    now: () => new Date('2026-12-26T12:00:00.000Z'),
  })
})

afterEach(async () => {
  await database.destroy()
  vi.unstubAllEnvs()
  await rm(rootDirectory, { recursive: true, force: true })
})

/** Проверяет, существует ли путь на диске. */
async function exists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

describe('AgentService', () => {
  it('ничего не создаёт при запуске и пустом списке агентов', async () => {
    expect(await service.list()).toEqual([])
    expect(await configService.list()).toEqual([])
    expect(await exists(join(rootDirectory, '.codex'))).toBe(false)
    expect(await exists(join(rootDirectory, 'storage'))).toBe(false)
  })

  it('создаёт агента на глобальной конфигурации без собственной папки', async () => {
    const configuration = await configService.create({
      name: 'Основная',
      folder: '.codex',
    })

    const agent = await service.create({
      name: '  ИИ-Агент  ',
      configId: configuration.id,
    })

    expect(agent).toMatchObject({
      id: 'agent-1',
      name: 'ИИ-Агент',
      configId: 'config-1',
      createdAt: '2026-12-26T12:00:00.000Z',
    })
    expect('folder' in agent).toBe(false)
    expect(await service.list()).toEqual([agent])
    expect(await service.get(agent.id)).toEqual(agent)
    expect(
      await readFile(join(rootDirectory, '.codex', 'config.toml'), 'utf8'),
    ).toBe(defaultAgentConfigText)
  })

  it('хранит индивидуальные настройки агента и отклоняет неверные значения', async () => {
    const configuration = await configService.create({ name: 'Основная' })
    const agent = await service.create({
      name: 'Агент с настройками',
      configId: configuration.id,
      settings: {
        instructions: 'Отвечай кратко',
        approval_policy: 'untrusted',
        sandbox_mode: 'read-only',
        model_reasoning_effort: 'high',
        features: { goals: false },
      },
    })

    expect(agent.settings).toEqual({
      instructions: 'Отвечай кратко',
      approval_policy: 'untrusted',
      sandbox_mode: 'read-only',
      model_reasoning_effort: 'high',
      features: { goals: false },
    })
    expect((await service.list())[0]?.settings).toEqual(agent.settings)
    expect(await readFile(configService.filePath(configuration), 'utf8')).toBe(
      defaultAgentConfigText,
    )

    const cleared = await service.update(agent.id, { settings: {} })
    expect(cleared.settings).toEqual({})

    await expect(
      service.update(agent.id, { settings: { approval_policy: 123 } }),
    ).rejects.toMatchObject({ code: 'validation' })
  })

  it('создаёт локального агента в профиле конфигурации storage', async () => {
    const configText = '# комментарий\nmodel = "gpt-5"\n'
    const configuration = await configService.create({
      name: 'Локальная',
      configText,
    })

    const agent = await service.create({
      name: 'Писатель',
      configId: configuration.id,
    })

    expect(agent.configId).toBe('config-1')
    expect(await readFile(configService.filePath(configuration), 'utf8')).toBe(
      configText,
    )
    expect(service.paths(configuration)).toEqual({
      home: join(rootDirectory, 'storage', 'configs', 'config-1'),
      workingDirectory: join(
        rootDirectory,
        'storage',
        'configs',
        'config-1',
        'work',
      ),
    })
  })

  it('позволяет нескольким агентам работать на одной конфигурации', async () => {
    const configuration = await configService.create({
      name: 'Общая',
      folder: '.codex',
    })

    const first = await service.create({
      name: 'Первый',
      configId: configuration.id,
      settings: { instructions: 'Кратко' },
    })

    const second = await service.create({
      name: 'Второй',
      configId: configuration.id,
      settings: { instructions: 'Подробно' },
    })

    expect(first.configId).toBe(configuration.id)
    expect(second.configId).toBe(configuration.id)
    expect((await service.list()).map((agent) => agent.name)).toEqual([
      'Первый',
      'Второй',
    ])
  })

  it('меняет имя, переключает конфигурацию и использует её профиль', async () => {
    const firstConfig = await configService.create({
      name: 'Первая',
      config: { model: 'first-model' },
    })

    const secondConfig = await configService.create({
      name: 'Вторая',
      config: { model: 'second-model' },
    })

    const agent = await service.create({
      name: 'Старое',
      configId: firstConfig.id,
    })

    const updated = await service.update(agent.id, {
      name: 'Новое',
      configId: secondConfig.id,
    })

    expect(updated).toMatchObject({
      name: 'Новое',
      configId: secondConfig.id,
    })
    expect(await service.get(agent.id)).toMatchObject({ name: 'Новое' })
    expect(
      await readFile(configService.filePath(secondConfig), 'utf8'),
    ).toContain('model = "second-model"')
    expect(
      await readFile(configService.filePath(firstConfig), 'utf8'),
    ).toContain('model = "first-model"')
  })

  it('требует настроенного агента для изменения и удаления', async () => {
    await expect(
      service.update('missing', { name: 'x' }),
    ).rejects.toMatchObject({ code: 'agent_not_configured' })
    await expect(service.delete('missing')).rejects.toMatchObject({
      code: 'agent_not_configured',
    })
  })

  it('удаляет запись агента, оставляя конфигурацию и её профиль на диске', async () => {
    const configuration = await configService.create({
      name: 'Общая',
      folder: '.codex',
    })

    const agent = await service.create({
      name: 'Агент',
      configId: configuration.id,
    })

    const configPath = join(rootDirectory, '.codex', 'config.toml')
    await writeFile(configPath, 'model = "custom"\n', 'utf8')

    await service.delete(agent.id)
    expect(await service.get(agent.id)).toBeUndefined()
    expect(await configService.get(configuration.id)).toBeDefined()
    expect(await exists(configPath)).toBe(true)
  })

  it('назначает legacy-агенту без configId рабочую конфигурацию', async () => {
    const timestamp = '2026-12-26T12:00:00.000Z'
    await database('agents').insert({
      id: 'legacy',
      name: 'Старый',
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    await service.migrateLegacyConfigs()

    const legacy = await service.require('legacy')
    expect(legacy.configId).toBe('config-1')
    const text = await readFile(
      join(rootDirectory, '.codex', 'config.toml'),
      'utf8',
    )

    expect(text).toContain('model_provider = "polza"')
    expect(text).toContain('env_key = "POLZA_API_KEY"')
  })

  it('возвращает нарушения вместо падения на повреждённом config.toml', async () => {
    const configuration = await configService.create({ name: 'Основная' })
    const agent = await service.create({
      name: 'Агент',
      configId: configuration.id,
    })

    await writeFile(configService.filePath(configuration), 'model = ', 'utf8')

    const config = await service.readConfig(agent)
    expect(config.exists).toBe(true)
    expect(config.issues.length).toBeGreaterThan(0)
    expect(config.config).toEqual({})
  })
})
