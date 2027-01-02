// @vitest-environment node

import { describe, expect, it } from 'vitest'

import { AgentProviderPool } from './AgentProviderPool'
import { AgentRegistry } from './AgentRegistry'
import type { Agent } from './AgentService'
import type { AgentConfiguration } from './AgentConfigService'
import { CoreCodexAgentAdapter } from '../codex/CoreCodexAgentAdapter'

const globalConfig: AgentConfiguration = {
  id: 'config-1',
  name: 'Глобальная',
  folder: '.codex',
  createdAt: '2026-12-26T12:00:00.000Z',
  updatedAt: '2026-12-26T12:00:00.000Z',
}

const localConfig: AgentConfiguration = {
  id: 'config-2',
  name: 'Локальная',
  folder: null,
  createdAt: '2026-12-26T12:00:00.000Z',
  updatedAt: '2026-12-26T12:00:00.000Z',
}

/** Собирает агента с заданными идентификатором, именем, конфигурацией и настройками. */
function agent(
  id: string,
  name: string,
  configId = 'config-1',
  settings: Agent['settings'] = {},
): Agent {
  return {
    id,
    name,
    configId,
    settings,
    createdAt: '2026-12-26T12:00:00.000Z',
    updatedAt: '2026-12-26T12:00:00.000Z',
  }
}

/** Создаёт реестр с общим адаптером Codex и пустым пулом менеджеров. */
function createPool(): {
  readonly registry: AgentRegistry
  readonly pool: AgentProviderPool
} {
  const registry = new AgentRegistry()
  if (!registry.getAdapter('core-codex')) {
    registry.registerAdapter(new CoreCodexAgentAdapter(() => undefined))
  }
  const pool = new AgentProviderPool({
    registry,
    rootDirectory: '/project',
  })

  return { registry, pool }
}

describe('AgentProviderPool', () => {
  it('регистрирует провайдера с id агента и адаптером core-codex', async () => {
    const { registry, pool } = createPool()
    pool.sync([agent('a1', 'Первый')], [globalConfig])

    expect(registry.listProviders()).toEqual([
      expect.objectContaining({
        id: 'a1',
        title: 'Первый',
        adapterId: 'core-codex',
        available: true,
      }),
    ])
    expect(pool.managerFor('a1')).toBeDefined()
    await pool.close()
  })

  it('обновляет имя провайдера без пересоздания менеджера', async () => {
    const { registry, pool } = createPool()
    pool.sync([agent('a1', 'Старое')], [globalConfig])
    const manager = pool.managerFor('a1')

    pool.sync([agent('a1', 'Новое')], [globalConfig])

    expect(registry.getProvider('a1')?.title).toBe('Новое')
    expect(pool.managerFor('a1')).toBe(manager)
    await pool.close()
  })

  it('возвращает имя агента и обновляет его после sync', async () => {
    const { pool } = createPool()
    pool.sync([agent('a1', 'Старое')], [globalConfig])

    expect(pool.nameFor('a1')).toBe('Старое')
    expect(pool.nameFor('missing')).toBeUndefined()

    pool.sync([agent('a1', 'Новое')], [globalConfig])

    expect(pool.nameFor('a1')).toBe('Новое')
    await pool.close()
  })

  it('удаляет провайдера только удалённого агента', async () => {
    const { registry, pool } = createPool()
    pool.sync(
      [agent('a1', 'Первый'), agent('a2', 'Второй', 'config-2')],
      [globalConfig, localConfig],
    )
    const first = pool.managerFor('a1')
    const second = pool.managerFor('a2')

    pool.sync([agent('a1', 'Первый')], [globalConfig, localConfig])

    expect(registry.getProvider('a2')).toBeUndefined()
    expect(registry.getProvider('a1')).toBeDefined()
    expect(pool.managerFor('a1')).toBe(first)
    expect(pool.managerFor('a2')).toBeUndefined()
    await expect(second?.close()).resolves.toBeUndefined()
    await pool.close()
  })

  it('даёт каждому агенту на общей конфигурации свой менеджер и личные настройки', async () => {
    const { registry, pool } = createPool()
    pool.sync(
      [
        agent('a1', 'Первый', 'config-1', { instructions: 'Кратко' }),
        agent('a2', 'Второй', 'config-1', { instructions: 'Подробно' }),
      ],
      [globalConfig],
    )

    expect(registry.listProviders().map((provider) => provider.id)).toEqual([
      'a1',
      'a2',
    ])
    expect(pool.managerFor('a1')).toBeDefined()
    expect(pool.managerFor('a2')).toBeDefined()
    expect(pool.managerFor('a1')).not.toBe(pool.managerFor('a2'))
    expect(pool.settingsFor('a1')).toEqual({ instructions: 'Кратко' })
    expect(pool.settingsFor('a2')).toEqual({ instructions: 'Подробно' })
    await pool.close()
  })

  it('перечисляет менеджеры всех настроенных агентов для ленты диалогов', async () => {
    const { pool } = createPool()
    pool.sync([agent('a1', 'Первый'), agent('a2', 'Второй')], [globalConfig])

    const entries = pool.listManagers()

    expect(entries.map((entry) => entry.agentId)).toEqual(['a1', 'a2'])
    expect(entries.map((entry) => entry.manager)).toEqual([
      pool.managerFor('a1'),
      pool.managerFor('a2'),
    ])
    await pool.close()
  })

  it('хранит config.toml конфигурации отдельно от личных настроек агента', async () => {
    const { pool } = createPool()
    const documents = new Map([
      [
        'config-1',
        {
          model_provider: 'polza',
          model_providers: { polza: { base_url: 'https://polza.ai/api/v1/' } },
        },
      ],
    ])

    pool.sync(
      [agent('a1', 'Первый', 'config-1', { instructions: 'Кратко' })],
      [globalConfig],
      documents,
    )

    expect(pool.settingsFor('a1')).toEqual({ instructions: 'Кратко' })
    expect(pool.profileFor('a1')).toEqual({
      model_provider: 'polza',
      model_providers: { polza: { base_url: 'https://polza.ai/api/v1/' } },
    })
    await pool.close()
  })

  it('пересоздаёт менеджер при переключении агента на другую конфигурацию', async () => {
    const { pool } = createPool()
    pool.sync([agent('a1', 'Первый')], [globalConfig, localConfig])
    const manager = pool.managerFor('a1')

    pool.sync([agent('a1', 'Первый', 'config-2')], [globalConfig, localConfig])

    expect(pool.managerFor('a1')).toBeDefined()
    expect(pool.managerFor('a1')).not.toBe(manager)
    await expect(manager?.close()).resolves.toBeUndefined()
    await pool.close()
  })
})
