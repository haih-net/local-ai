import { describe, expect, it } from 'vitest'

import type { ActivityRequest } from '../activity/interfaces'
import { summarizeTaskManagerActivity } from './model'

/** Создаёт запрос активности для проверки агрегатов верхней панели. */
const createRequest = (
  overrides: Partial<ActivityRequest> = {},
): ActivityRequest => ({
  key: 'message:1',
  source: 'message',
  id: 'message-1',
  agentId: 'agent-1',
  title: 'Запрос',
  prompt: '',
  status: 'running',
  startedAt: '2026-12-30T10:00:00.000Z',
  updatedAt: '2026-12-30T10:00:00.000Z',
  turns: [],
  log: [],
  lastSequence: 1,
  ...overrides,
})

describe('summarizeTaskManagerActivity', () => {
  it('группирует активные запросы по агентам и считает диалоги, контекст, ходы и инструменты', () => {
    const summary = summarizeTaskManagerActivity(
      [
        createRequest({
          key: 'message:1',
          agentId: 'agent-1',
          context: { tokens: 1000, window: 122000, estimated: false },
          turns: [
            {
              id: 'turn-1',
              status: 'running',
              startedAt: '2026-12-30T10:00:00.000Z',
              updatedAt: '2026-12-30T10:00:00.000Z',
              items: [
                {
                  id: 'item-1',
                  kind: 'tool',
                  title: 'exec',
                  text: '',
                  status: 'running',
                },
                {
                  id: 'item-2',
                  kind: 'message',
                  title: 'Ответ',
                  text: '',
                  status: 'running',
                },
              ],
              log: [],
            },
          ],
        }),
        createRequest({
          key: 'task:2',
          source: 'task',
          id: 'task-2',
          agentId: 'agent-1',
          context: { tokens: 500, window: 122000, estimated: false },
          turns: [
            {
              id: 'turn-2',
              status: 'succeeded',
              startedAt: '2026-12-30T10:00:00.000Z',
              updatedAt: '2026-12-30T10:00:00.000Z',
              items: [
                {
                  id: 'item-3',
                  kind: 'tool',
                  title: 'read',
                  text: '',
                  status: 'succeeded',
                },
                {
                  id: 'item-4',
                  kind: 'tool',
                  title: 'write',
                  text: '',
                  status: 'succeeded',
                },
              ],
              log: [],
            },
          ],
        }),
        createRequest({
          key: 'message:3',
          agentId: 'agent-2',
          status: 'waiting',
        }),
        createRequest({
          key: 'message:4',
          agentId: 'agent-1',
          status: 'succeeded',
          context: { tokens: 9000, window: null, estimated: true },
          turns: [
            {
              id: 'turn-3',
              status: 'succeeded',
              startedAt: '2026-12-30T10:00:00.000Z',
              updatedAt: '2026-12-30T10:00:00.000Z',
              items: [],
              log: [],
            },
          ],
        }),
      ],
      new Map([
        ['agent-1', 'Основной агент'],
        ['agent-2', 'Второй агент'],
      ]),
    )

    expect(summary.agents).toEqual([
      { agentId: 'agent-2', name: 'Второй агент', activeDialogs: 1 },
      { agentId: 'agent-1', name: 'Основной агент', activeDialogs: 2 },
    ])
    expect(summary.totals).toEqual({
      requests: 3,
      contextTokens: 1500,
      turns: 2,
      toolCalls: 3,
    })
  })

  it('подписывает запросы без агента и возвращает нулевые суммы без активных задач', () => {
    const withUnknown = summarizeTaskManagerActivity(
      [createRequest({ key: 'message:5', agentId: undefined })],
      new Map(),
    )

    expect(withUnknown.agents).toEqual([
      { agentId: '', name: 'Агент не указан', activeDialogs: 1 },
    ])

    const empty = summarizeTaskManagerActivity(
      [createRequest({ status: 'succeeded' })],
      new Map(),
    )

    expect(empty).toEqual({
      agents: [],
      totals: { requests: 0, contextTokens: 0, turns: 0, toolCalls: 0 },
    })
  })
})
