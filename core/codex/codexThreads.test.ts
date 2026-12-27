// @vitest-environment node

import { describe, expect, it } from 'vitest'

import {
  codexAgentOriginator,
  isAgentDialogThread,
  mapCoreCodexThreadList,
  mapCoreCodexThreadRead,
  selectAgentDialogs,
  selectCoreCodexThreadMessages,
  type CoreCodexThreadMessage,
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

/** Собирает сообщение переписки для проверок отбора и лимита. */
function message(
  role: CoreCodexThreadMessage['role'],
  text: string,
  createdAt: string,
): CoreCodexThreadMessage {
  return { role, text, createdAt }
}

describe('mapCoreCodexThreadRead', () => {
  it('переводит ходы thread/read в сообщения user и assistant без инструментов', () => {
    const details = mapCoreCodexThreadRead({
      thread: {
        id: 'thread-1',
        name: 'Диалог агента',
        preview: 'Привет',
        createdAt: 1_766_800_000,
        updatedAt: 1_766_800_500,
        originator: 'local-ai-core:agent-1',
        parentThreadId: null,
        turns: [
          {
            id: 'turn-1',
            startedAt: 1_766_800_100,
            completedAt: 1_766_800_200,
            items: [
              {
                id: 'u1',
                type: 'userMessage',
                content: [
                  { type: 'text', text: 'Привет' },
                  { type: 'image', url: 'https://example.test/image.png' },
                  { type: 'text', text: 'Вторая строка' },
                ],
                startedAtMs: 1_766_800_100_000,
              },
              { id: 'r1', type: 'reasoning', summary: ['думаю'] },
              {
                id: 'c1',
                type: 'commandExecution',
                command: 'ls',
                aggregatedOutput: 'file',
              },
              {
                id: 'a1',
                type: 'agentMessage',
                text: 'Ответ',
                startedAtMs: 1_766_800_200_000,
              },
            ],
          },
          {
            id: 'turn-2',
            startedAt: 1_766_800_300,
            items: [
              {
                id: 'u2',
                type: 'userMessage',
                content: [{ type: 'text', text: 'Ещё вопрос' }],
              },
              { id: 'a2', type: 'agentMessage', text: 'Ещё ответ' },
            ],
          },
        ],
      },
    })

    expect(details.thread).toMatchObject({
      id: 'thread-1',
      title: 'Диалог агента',
      originator: 'local-ai-core:agent-1',
    })
    expect(details.messages).toEqual([
      {
        role: 'user',
        text: 'Привет\nВторая строка',
        createdAt: new Date(1_766_800_100_000).toISOString(),
      },
      {
        role: 'assistant',
        text: 'Ответ',
        createdAt: new Date(1_766_800_200_000).toISOString(),
      },
      {
        role: 'user',
        text: 'Ещё вопрос',
        createdAt: new Date(1_766_800_300_000).toISOString(),
      },
      {
        role: 'assistant',
        text: 'Ещё ответ',
        createdAt: new Date(1_766_800_300_000).toISOString(),
      },
    ])
  })

  it('сортирует сообщения по времени по возрастанию и пропускает пустые', () => {
    const details = mapCoreCodexThreadRead({
      thread: {
        id: 'thread-1',
        preview: '',
        createdAt: 1_766_800_000,
        updatedAt: 1_766_800_500,
        turns: [
          {
            id: 'turn-1',
            startedAt: 1_766_800_300,
            items: [
              {
                id: 'a1',
                type: 'agentMessage',
                text: 'Поздний ответ',
                startedAtMs: 1_766_800_300_000,
              },
            ],
          },
          {
            id: 'turn-2',
            startedAt: 1_766_800_100,
            items: [
              { id: 'u1', type: 'userMessage', content: [] },
              {
                id: 'u2',
                type: 'userMessage',
                content: [{ type: 'text', text: 'Ранний вопрос' }],
                startedAtMs: 1_766_800_100_000,
              },
              { id: 'a2', type: 'agentMessage', text: '   ' },
            ],
          },
        ],
      },
    })

    expect(details.messages).toEqual([
      {
        role: 'user',
        text: 'Ранний вопрос',
        createdAt: new Date(1_766_800_100_000).toISOString(),
      },
      {
        role: 'assistant',
        text: 'Поздний ответ',
        createdAt: new Date(1_766_800_300_000).toISOString(),
      },
    ])
  })

  it('возвращает пустую переписку, когда ходы не запрошены', () => {
    const details = mapCoreCodexThreadRead({
      thread: {
        id: 'thread-1',
        preview: '',
        createdAt: 1_766_800_000,
        updatedAt: 1_766_800_100,
        turns: [],
      },
    })

    expect(details.messages).toEqual([])
  })

  it('отклоняет ответ без объекта thread', () => {
    expect(() => mapCoreCodexThreadRead({})).toThrow('thread/read')
  })
})

describe('selectCoreCodexThreadMessages', () => {
  it('оставляет последние сообщения, сохраняя порядок по возрастанию', () => {
    const messages = [
      message('user', 'первый', '2026-12-26T10:00:00.000Z'),
      message('assistant', 'второй', '2026-12-26T10:00:01.000Z'),
      message('user', 'третий', '2026-12-26T10:00:02.000Z'),
    ]

    expect(selectCoreCodexThreadMessages(messages, 2)).toEqual([
      messages[1],
      messages[2],
    ])
  })

  it('возвращает все сообщения без лимита и пустой список при нулевом лимите', () => {
    const messages = [
      message('user', 'первый', '2026-12-26T10:00:00.000Z'),
      message('assistant', 'второй', '2026-12-26T10:00:01.000Z'),
    ]

    expect(selectCoreCodexThreadMessages(messages)).toEqual(messages)
    expect(selectCoreCodexThreadMessages(messages, 0)).toEqual([])
  })
})

describe('isAgentDialogThread', () => {
  it('считает своим только тред агента без субагентского ответвления', () => {
    expect(
      isAgentDialogThread(
        thread({ id: 'own', originator: 'local-ai-core:agent-1' }),
        'agent-1',
      ),
    ).toBe(true)
    expect(
      isAgentDialogThread(
        thread({ id: 'other', originator: 'local-ai-core:agent-2' }),
        'agent-1',
      ),
    ).toBe(false)
    expect(
      isAgentDialogThread(
        thread({
          id: 'sub',
          originator: 'local-ai-core:agent-1',
          parentThreadId: 'own',
        }),
        'agent-1',
      ),
    ).toBe(false)
  })
})
