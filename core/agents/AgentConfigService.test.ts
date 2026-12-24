// @vitest-environment node

import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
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
let agentService: AgentService

beforeEach(async () => {
  rootDirectory = await mkdtemp(join(tmpdir(), 'local-ai-agent-configs-'))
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
  let agentCounter = 0
  agentService = new AgentService({
    database,
    rootDirectory,
    configService,
    createId: () => `agent-${(agentCounter += 1)}`,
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

describe('AgentConfigService', () => {
  it('создаёт конфигурацию с рабочим шаблоном Polza.ai', async () => {
    const configuration = await configService.create({
      name: '  Основная  ',
    })

    const view = await configService.view(configuration)

    expect(configuration).toMatchObject({
      id: 'config-1',
      name: 'Основная',
      folder: null,
      createdAt: '2026-12-26T12:00:00.000Z',
    })
    expect(view.state.configText).toBe(defaultAgentConfigText)
    expect(view.state.config).toMatchObject({
      model: 'deepseek/deepseek-v4.1-flash-1214',
      model_provider: 'polza',
      project_doc_max_bytes: 0,
      model_providers: {
        polza: {
          base_url: 'https://polza.ai/api/v1/',
          env_key: 'POLZA_API_KEY',
          wire_api: 'responses',
        },
      },
    })
  })

  it('хранит несколько провайдеров в одной конфигурации и меняет модель', async () => {
    const configuration = await configService.create({
      name: 'Мультипровайдер',
      config: {
        model: 'deepseek/deepseek-v4.1-flash-1214',
        model_provider: 'polza',
        model_providers: {
          polza: {
            name: 'Polza.ai',
            base_url: 'https://polza.ai/api/v1/',
            env_key: 'POLZA_API_KEY',
            wire_api: 'responses',
          },
          local: {
            name: 'LM Studio',
            base_url: 'http://127.0.0.1:1234/v1/',
            wire_api: 'chat',
          },
        },
      },
    })

    const updated = await configService.update(configuration.id, {
      name: 'Мультипровайдер 2',
      config: {
        ...(await configService.readState(configuration)).config,
        model_provider: 'local',
        model: 'qwen3.5-9b',
      },
    })

    const view = await configService.view(updated)

    expect(view.configuration.name).toBe('Мультипровайдер 2')
    expect(view.state.config).toMatchObject({
      model_provider: 'local',
      model: 'qwen3.5-9b',
      model_providers: { polza: { env_key: 'POLZA_API_KEY' }, local: {} },
    })
  })

  it('сохраняет сырой TOML и возвращает ошибки валидации', async () => {
    const configuration = await configService.create({
      name: 'Комментарии',
      configText: '# комментарий\nmodel = "gpt-5"\n',
    })

    expect(await readFile(configService.filePath(configuration), 'utf8')).toBe(
      '# комментарий\nmodel = "gpt-5"\n',
    )

    await expect(
      configService.update(configuration.id, { configText: 'model = ' }),
    ).rejects.toMatchObject({ code: 'agent_config_invalid' })
    await expect(configService.create({ name: '  ' })).rejects.toMatchObject({
      code: 'validation',
    })
  })

  it('позволяет создать несколько агентов на одной конфигурации с личными настройками', async () => {
    const configuration = await configService.create({ name: 'Общая' })

    const first = await agentService.create({
      name: 'Первый',
      configId: configuration.id,
      settings: { instructions: 'Отвечай кратко' },
    })

    const second = await agentService.create({
      name: 'Второй',
      configId: configuration.id,
      settings: { instructions: 'Отвечай подробно' },
    })

    expect(first.configId).toBe(configuration.id)
    expect(second.configId).toBe(configuration.id)
    expect(first.settings).toEqual({ instructions: 'Отвечай кратко' })
    expect(second.settings).toEqual({ instructions: 'Отвечай подробно' })
    await expect(configService.delete(configuration.id)).rejects.toMatchObject({
      code: 'agent_config_in_use',
    })

    await agentService.delete(first.id)
    await agentService.delete(second.id)
    await configService.delete(configuration.id)
    expect(await configService.list()).toEqual([])
    expect(await exists(configService.directory(configuration))).toBe(false)
  })

  it('разрешает только одну глобальную конфигурацию .codex и пишет её профиль в корень', async () => {
    const globalConfig = await configService.create({
      name: 'Глобальная',
      folder: '.codex',
    })

    expect(globalConfig.folder).toBe('.codex')
    expect(
      await readFile(join(rootDirectory, '.codex', 'config.toml'), 'utf8'),
    ).toBe(defaultAgentConfigText)

    await expect(
      configService.create({ name: 'Вторая глобальная', folder: '.codex' }),
    ).rejects.toMatchObject({ code: 'agent_config_folder_taken' })
  })

  it('возвращает рабочий шаблон вместо сломанного config.toml прошлой версии', async () => {
    await mkdir(join(rootDirectory, '.codex'), { recursive: true })
    await writeFile(
      join(rootDirectory, '.codex', 'config.toml'),
      'model = "deepseek/deepseek-v4.1-flash-1214"\n',
      'utf8',
    )

    const draft = await configService.configDraft('.codex')
    expect(draft.exists).toBe(false)
    expect(draft.configText).toBe(defaultAgentConfigText)
  })

  it('сохраняет валидный существующий config.toml для мастера', async () => {
    await mkdir(join(rootDirectory, '.codex'), { recursive: true })
    const valid = `model = "deepseek/deepseek-v4.1-flash-1214"
model_provider = "polza"

[model_providers.polza]
name = "Polza.ai"
base_url = "https://polza.ai/api/v1/"
env_key = "POLZA_API_KEY"
`

    await writeFile(join(rootDirectory, '.codex', 'config.toml'), valid, 'utf8')

    const draft = await configService.configDraft('.codex')
    expect(draft.exists).toBe(true)
    expect(draft.configText).toBe(valid)
  })
})
