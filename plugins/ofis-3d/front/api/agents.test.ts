import { beforeEach, vi } from 'vitest'

const graphql = vi.hoisted(() => ({
  requestGraphql: vi.fn(),
}))

vi.mock('@local-ai/plugin-contracts/front', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@local-ai/plugin-contracts/front')>()

  return { ...actual, requestGraphql: graphql.requestGraphql }
})

import { fetchOfis3dAgents, sortOfis3dAgents } from './agents'

/** Ответ ядра: агенты приходят в произвольном порядке. */
const agentRecords = [
  {
    id: 'b',
    name: 'Тех Лид',
    configId: 'cfg',
    configName: 'Codex',
    settings: {},
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
  },
  {
    id: 'a',
    name: 'CEO',
    configId: 'cfg',
    configName: 'Codex',
    settings: {},
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
  },
]

describe('fetchOfis3dAgents', () => {
  beforeEach(() => {
    graphql.requestGraphql.mockReset()
  })

  it('запрашивает у ядра тот же набор полей агента, что окно «Агенты»', async () => {
    graphql.requestGraphql.mockResolvedValue({ agents: agentRecords })

    await fetchOfis3dAgents()

    const [query] = graphql.requestGraphql.mock.calls[0] as [string]

    expect(query).toContain('query Agents')
    for (const field of [
      'id',
      'name',
      'configId',
      'configName',
      'settings',
      'createdAt',
      'updatedAt',
    ]) {
      expect(query).toContain(field)
    }
  })

  it('отдаёт агентов в стабильном порядке: по имени, затем по id', async () => {
    graphql.requestGraphql.mockResolvedValue({ agents: agentRecords })

    await expect(fetchOfis3dAgents()).resolves.toEqual([
      { id: 'b', name: 'Тех Лид' },
      { id: 'a', name: 'CEO' },
    ])
  })
})

describe('sortOfis3dAgents', () => {
  it('при одинаковых именах решает по id, не меняя исходный массив', () => {
    const source = [
      { id: '2', name: 'Агент' },
      { id: '1', name: 'Агент' },
    ]

    expect(sortOfis3dAgents(source)).toEqual([
      { id: '1', name: 'Агент' },
      { id: '2', name: 'Агент' },
    ])
    expect(source[0]?.id).toBe('2')
  })
})
