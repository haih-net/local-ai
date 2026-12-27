// @vitest-environment node

import { describe, expect, it } from 'vitest'

import {
  codexAgentOriginator,
  mapCoreCodexThreadList,
  selectAgentDialogs,
  type CoreCodexThreadSummary,
} from './codexThreads'

/** Собирает сводку треда с заданными полями. */
function thread(
  overrides: Partial<CoreCodexThreadSummary> & { readonly id: string },
): CoreCodexThreadSummary {
  return {
    title: null,
    preview: '',
    createdAt: '2026-12-26T10:00:00.000Z',
    updatedAt: '2026-12-26T10:00:00.000Z',
    originator: null,
    parentThreadId: null,
    ...overrides,
  }
}

describe('codexAgentOriginator', () => {
  it('добавляет id агента к префиксу local-ai-core', () => {
    expect(codexAgentOriginator('agent-1')).toBe('local-ai-core:agent-1')
    expect(codexAgentOriginator('  agent-1  ')).toBe('local-ai-core:agent-1')
  })

  it('без корректного id возвращает общий local-ai-core', () => {
    expect(codexAgentOriginator()).toBe('local-ai-core')
    expect(codexAgentOriginator('   ')).toBe('local-ai-core')
    expect(codexAgentOriginator('агент 1')).toBe('local-ai-core')
  })
})

describe('mapCoreCodexThreadList', () => {
  it('переводит ответ thread/list в сводки с ISO-датами и курсором', () => {
    const page = mapCoreCodexThreadList({
      data: [
        {
          id: 'thread-1',
          name: 'Первый диалог',
          preview: 'Привет',
          createdAt: 1_766_800_000,
          updatedAt: 1_766_800_100,
          originator: 'local-ai-core:agent-1',
          parentThreadId: null,
        },
        {
          id: 'thread-2',
          name: '   ',
          preview: 'Без названия',
          createdAt: 1_766_800_200,
          updatedAt: 1_766_800_300,
          originator: null,
        },
        { id: 'broken', createdAt: 'not-a-number', updatedAt: 1 },
      ],
      nextCursor: 'cursor-2',
    })

    expect(page.threads).toEqual([
      {
        id: 'thread-1',
        title: 'Первый диалог',
        preview: 'Привет',
        createdAt: new Date(1_766_800_000_000).toISOString(),
        updatedAt: new Date(1_766_800_100_000).toISOString(),
        originator: 'local-ai-core:agent-1',
        parentThreadId: null,
      },
      {
        id: 'thread-2',
        title: null,
        preview: 'Без названия',
        createdAt: new Date(1_766_800_200_000).toISOString(),
        updatedAt: new Date(1_766_800_300_000).toISOString(),
        originator: null,
        parentThreadId: null,
      },
    ])
    expect(page.nextCursor).toBe('cursor-2')
  })

  it('отклоняет ответ без массива data', () => {
    expect(() => mapCoreCodexThreadList({ data: null })).toThrow('thread/list')
  })
})

describe('selectAgentDialogs', () => {
  it('оставляет треды агента без субагентских и сортирует по updatedAt desc', () => {
    const dialogs = selectAgentDialogs(
      [
        thread({
          id: 'old',
          originator: 'local-ai-core:agent-1',
          updatedAt: '2026-12-26T09:00:00.000Z',
        }),
        thread({
          id: 'new',
          originator: 'local-ai-core:agent-1',
          updatedAt: '2026-12-26T11:00:00.000Z',
        }),
        thread({
          id: 'other',
          originator: 'local-ai-core:agent-2',
          updatedAt: '2026-12-26T12:00:00.000Z',
        }),
        thread({
          id: 'legacy',
          originator: 'local-ai-core',
          updatedAt: '2026-12-26T12:00:00.000Z',
        }),
        thread({
          id: 'sub',
          originator: 'local-ai-core:agent-1',
          parentThreadId: 'old',
          updatedAt: '2026-12-26T12:00:00.000Z',
        }),
      ],
      'agent-1',
    )

    expect(dialogs.map((dialog) => dialog.id)).toEqual(['new', 'old'])
  })

  it('ограничивает выборку переданным лимитом', () => {
    const dialogs = selectAgentDialogs(
      [
        thread({
          id: 'a',
          originator: 'local-ai-core:agent-1',
          updatedAt: '2026-12-26T09:00:00.000Z',
        }),
        thread({
          id: 'b',
          originator: 'local-ai-core:agent-1',
          updatedAt: '2026-12-26T11:00:00.000Z',
        }),
      ],
      'agent-1',
      1,
    )

    expect(dialogs.map((dialog) => dialog.id)).toEqual(['b'])
  })
})
