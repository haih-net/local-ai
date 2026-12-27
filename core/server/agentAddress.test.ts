import { GraphQLError } from 'graphql'
import { describe, expect, it } from 'vitest'

import type { Agent } from '../agents/AgentService'
import { resolveAgentAddress, type AgentAddressSource } from './agentAddress'

/** Собирает агента с заданными идентификатором и датой создания. */
function agent(id: string, createdAt: string): Agent {
  return {
    id,
    name: `Агент ${id}`,
    configId: 'config-1',
    settings: {},
    createdAt,
    updatedAt: createdAt,
  }
}

/** Создаёт источник агентов в памяти по образцу AgentService. */
function createSource(agents: readonly Agent[]): AgentAddressSource {
  return {
    list: async () => agents,
    get: async (id) => agents.find((item) => item.id === id),
  }
}

describe('resolveAgentAddress', () => {
  it('без agentId возвращает первого по createdAt агента', async () => {
    const source = createSource([
      agent('late', '2026-12-27T10:00:00.000Z'),
      agent('early', '2026-12-26T10:00:00.000Z'),
    ])

    await expect(resolveAgentAddress(source, undefined)).resolves.toBe('early')
    await expect(resolveAgentAddress(source, null)).resolves.toBe('early')
    await expect(resolveAgentAddress(source, '')).resolves.toBe('early')
    await expect(resolveAgentAddress(source, '   ')).resolves.toBe('early')
  })

  it('при равном createdAt выбирает агента с наименьшим id', async () => {
    const source = createSource([
      agent('b-agent', '2026-12-26T10:00:00.000Z'),
      agent('a-agent', '2026-12-26T10:00:00.000Z'),
    ])

    await expect(resolveAgentAddress(source, undefined)).resolves.toBe(
      'a-agent',
    )
  })

  it('возвращает существующего агента по переданному agentId', async () => {
    const source = createSource([
      agent('main', '2026-12-26T10:00:00.000Z'),
      agent('other', '2026-12-27T10:00:00.000Z'),
    ])

    await expect(resolveAgentAddress(source, 'other')).resolves.toBe('other')
    await expect(resolveAgentAddress(source, ' other ')).resolves.toBe('other')
  })

  it('не считает внешнего провайдера адресатом агента', async () => {
    const source = createSource([agent('main', '2026-12-26T10:00:00.000Z')])

    const error = await resolveAgentAddress(source, 'openrouter').catch(
      (caught: unknown) => caught,
    )

    expect(error).toBeInstanceOf(GraphQLError)
    expect(error).toMatchObject({
      message: 'Агент openrouter не найден',
      extensions: { code: 'not_found' },
    })
  })

  it('выбрасывает not_found с текстом «Агент <id> не найден»', async () => {
    const source = createSource([agent('main', '2026-12-26T10:00:00.000Z')])

    const error = await resolveAgentAddress(source, 'missing-id').catch(
      (caught: unknown) => caught,
    )

    expect(error).toBeInstanceOf(GraphQLError)
    expect(error).toMatchObject({
      message: 'Агент missing-id не найден',
      extensions: { code: 'not_found' },
    })
  })

  it('выбрасывает not_found, если агентов нет вообще', async () => {
    const source = createSource([])

    const error = await resolveAgentAddress(source, undefined).catch(
      (caught: unknown) => caught,
    )

    expect(error).toBeInstanceOf(GraphQLError)
    expect(error).toMatchObject({ extensions: { code: 'not_found' } })
    expect((error as GraphQLError).message).toContain('Не найдено ни одного')
  })
})
