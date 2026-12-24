// @vitest-environment node

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Knex } from 'knex'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AgentService } from './AgentService'
import { AgentConfigService } from './AgentConfigService'
import {
  DesktopShortcutService,
  DesktopShortcutError,
} from './DesktopShortcutService'
import { createDatabase, migrateDatabase } from '../server/database'

let rootDirectory: string
let database: Knex
let agentService: AgentService
let configId: string
let service: DesktopShortcutService

beforeEach(async () => {
  rootDirectory = await mkdtemp(join(tmpdir(), 'local-ai-shortcuts-'))
  vi.stubEnv('DATABASE_CLIENT', 'sqlite')
  vi.stubEnv('DATABASE_FILENAME', ':memory:')
  database = createDatabase()
  await migrateDatabase(database)
  const configService = new AgentConfigService({
    database,
    rootDirectory,
    createId: () => 'config-1',
  })

  configId = (await configService.create({ name: 'Основная' })).id
  let agentCounter = 0
  agentService = new AgentService({
    database,
    rootDirectory,
    configService,
    createId: () => `agent-${(agentCounter += 1)}`,
  })
  let shortcutCounter = 0
  service = new DesktopShortcutService({
    database,
    agentService,
    createId: () => `shortcut-${(shortcutCounter += 1)}`,
    now: () => new Date('2026-12-26T12:00:00.000Z'),
  })
})

afterEach(async () => {
  await database.destroy()
  vi.unstubAllEnvs()
  await rm(rootDirectory, { recursive: true, force: true })
})

describe('DesktopShortcutService', () => {
  it('создаёт, перечисляет, меняет и удаляет ярлыки', async () => {
    const first = await service.create({
      title: 'Настройки',
      icon: 'settings',
      targetKind: 'app',
      targetId: 'settings',
    })

    const second = await service.create({
      title: 'Заметки',
      icon: 'notebook',
      targetKind: 'app',
      targetId: 'notes',
    })

    expect(first.order).toBe(0)
    expect(second.order).toBe(1)
    expect(await service.list()).toEqual([first, second])

    const updated = await service.update(first.id, {
      title: 'Тема',
      order: 5,
    })

    expect(updated).toMatchObject({ title: 'Тема', order: 5 })
    expect((await service.list()).map((item) => item.id)).toEqual([
      second.id,
      first.id,
    ])

    await service.delete(second.id)
    expect((await service.list()).map((item) => item.id)).toEqual([first.id])
  })

  it('требует существующего агента для цели agent', async () => {
    await expect(
      service.create({
        title: 'Агент',
        icon: 'bot',
        targetKind: 'agent',
        targetId: 'missing',
      }),
    ).rejects.toMatchObject({ code: 'agent_not_configured' })

    const agent = await agentService.create({
      name: 'Писатель',
      configId,
    })

    const shortcut = await service.create({
      title: 'Писатель',
      icon: 'bot',
      targetKind: 'agent',
      targetId: agent.id,
    })

    expect(shortcut.targetId).toBe(agent.id)
  })

  it('отклоняет пустое название и неизвестный вид цели', async () => {
    await expect(
      service.create({
        title: '  ',
        icon: 'bot',
        targetKind: 'app',
        targetId: 'settings',
      }),
    ).rejects.toBeInstanceOf(DesktopShortcutError)

    await expect(
      service.create({
        title: 'Ярлык',
        icon: 'bot',
        targetKind: 'website' as 'app',
        targetId: 'x',
      }),
    ).rejects.toMatchObject({ code: 'validation' })
  })

  it('удаляет ярлыки цели при удалении агента', async () => {
    const agent = await agentService.create({
      name: 'Агент',
      configId,
    })

    await service.create({
      title: 'Агент',
      icon: 'bot',
      targetKind: 'agent',
      targetId: agent.id,
    })
    await service.create({
      title: 'Настройки',
      icon: 'settings',
      targetKind: 'app',
      targetId: 'settings',
    })

    await service.deleteByTarget('agent', agent.id)

    expect(await service.list()).toEqual([
      expect.objectContaining({ targetKind: 'app', targetId: 'settings' }),
    ])
  })
})
