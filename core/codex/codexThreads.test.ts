// @vitest-environment node

import { describe, expect, it } from 'vitest'

import {
  codexAgentOriginator,
  isAgentDialogThread,
  mapCoreCodexThreadRead,
  selectAgentDialogs,
  selectCoreCodexThreadMessages,
  type CoreAgentDialog,
  type CoreAgentDialogSort,
  type CoreAgentDialogsQuery,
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
    tokensUsed: 0,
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

describe('selectAgentDialogs', () => {
  const agentOriginator = 'local-ai-core:agent-1'
  const secondOriginator = 'local-ai-core:agent-2'

  /** Сортировка по полю в направлении для проверок. */
  function sort(
    field: CoreAgentDialogSort['field'],
    direction: CoreAgentDialogSort['direction'],
  ): CoreAgentDialogSort {
    return { field, direction }
  }

  /** Отбирает диалоги агента agent-1 из его тредов. */
  function dialogsOfAgent(
    threads: readonly CoreCodexThreadSummary[],
    query: Omit<CoreAgentDialogsQuery, 'agentId'> & {
      readonly agentId?: string
    },
  ): readonly CoreAgentDialog[] {
    return selectAgentDialogs([{ agentId: 'agent-1', threads }], {
      agentId: 'agent-1',
      ...query,
    })
  }

  it('оставляет треды агента без субагентских и сортирует по выбранному полю', () => {
    const threads = [
      thread({
        id: 'old',
        originator: agentOriginator,
        updatedAt: '2026-12-26T09:00:00.000Z',
      }),
      thread({
        id: 'new',
        originator: agentOriginator,
        updatedAt: '2026-12-26T11:00:00.000Z',
      }),
      thread({
        id: 'other',
        originator: secondOriginator,
        updatedAt: '2026-12-26T12:00:00.000Z',
      }),
      thread({
        id: 'legacy',
        originator: 'local-ai-core',
        updatedAt: '2026-12-26T12:00:00.000Z',
      }),
      thread({
        id: 'sub',
        originator: agentOriginator,
        parentThreadId: 'old',
        updatedAt: '2026-12-26T12:00:00.000Z',
      }),
    ]

    const dialogs = dialogsOfAgent(threads, { sort: sort('updatedAt', 'desc') })

    expect(dialogs.map((dialog) => dialog.id)).toEqual(['new', 'old'])
    expect(dialogs.map((dialog) => dialog.agentId)).toEqual([
      'agent-1',
      'agent-1',
    ])
  })

  it('сортирует по дате обновления в обе стороны', () => {
    const threads = [
      thread({
        id: 'middle',
        originator: agentOriginator,
        updatedAt: '2026-12-26T10:00:00.000Z',
      }),
      thread({
        id: 'early',
        originator: agentOriginator,
        updatedAt: '2026-12-26T09:00:00.000Z',
      }),
      thread({
        id: 'late',
        originator: agentOriginator,
        updatedAt: '2026-12-26T11:00:00.000Z',
      }),
    ]

    expect(
      dialogsOfAgent(threads, { sort: sort('updatedAt', 'desc') }).map(
        (dialog) => dialog.id,
      ),
    ).toEqual(['late', 'middle', 'early'])
    expect(
      dialogsOfAgent(threads, { sort: sort('updatedAt', 'asc') }).map(
        (dialog) => dialog.id,
      ),
    ).toEqual(['early', 'middle', 'late'])
  })

  it('сортирует по дате создания в обе стороны', () => {
    const threads = [
      thread({
        id: 'middle',
        originator: agentOriginator,
        createdAt: '2026-12-26T10:00:00.000Z',
        updatedAt: '2026-12-27T10:00:00.000Z',
      }),
      thread({
        id: 'early',
        originator: agentOriginator,
        createdAt: '2026-12-26T09:00:00.000Z',
        updatedAt: '2026-12-28T10:00:00.000Z',
      }),
      thread({
        id: 'late',
        originator: agentOriginator,
        createdAt: '2026-12-26T11:00:00.000Z',
        updatedAt: '2026-12-25T10:00:00.000Z',
      }),
    ]

    expect(
      dialogsOfAgent(threads, { sort: sort('createdAt', 'desc') }).map(
        (dialog) => dialog.id,
      ),
    ).toEqual(['late', 'middle', 'early'])
    expect(
      dialogsOfAgent(threads, { sort: sort('createdAt', 'asc') }).map(
        (dialog) => dialog.id,
      ),
    ).toEqual(['early', 'middle', 'late'])
  })

  it('сортирует по числу использованных токенов в обе стороны', () => {
    const threads = [
      thread({ id: 'many', originator: agentOriginator, tokensUsed: 1500 }),
      thread({ id: 'few', originator: agentOriginator, tokensUsed: 200 }),
      thread({ id: 'none', originator: agentOriginator, tokensUsed: 0 }),
    ]

    expect(
      dialogsOfAgent(threads, { sort: sort('tokensUsed', 'desc') }).map(
        (dialog) => dialog.id,
      ),
    ).toEqual(['many', 'few', 'none'])
    expect(
      dialogsOfAgent(threads, { sort: sort('tokensUsed', 'asc') }).map(
        (dialog) => dialog.id,
      ),
    ).toEqual(['none', 'few', 'many'])
  })

  it('сортирует по названию без учёта регистра, пустое название берёт из preview', () => {
    const threads = [
      thread({
        id: 'preview-only',
        originator: agentOriginator,
        title: null,
        preview: 'бета',
      }),
      thread({ id: 'lower', originator: agentOriginator, title: 'альфа' }),
      thread({ id: 'upper', originator: agentOriginator, title: 'Альфа' }),
    ]

    expect(
      dialogsOfAgent(threads, { sort: sort('title', 'asc') }).map(
        (dialog) => dialog.id,
      ),
    ).toEqual(['lower', 'upper', 'preview-only'])
    expect(
      dialogsOfAgent(threads, { sort: sort('title', 'desc') }).map(
        (dialog) => dialog.id,
      ),
    ).toEqual(['preview-only', 'lower', 'upper'])
  })

  it('при равенстве значений сортирует по id по возрастанию в обе стороны', () => {
    const threads = [
      thread({ id: 'b', originator: agentOriginator, tokensUsed: 10 }),
      thread({ id: 'a', originator: agentOriginator, tokensUsed: 10 }),
    ]

    expect(
      dialogsOfAgent(threads, { sort: sort('tokensUsed', 'desc') }).map(
        (dialog) => dialog.id,
      ),
    ).toEqual(['a', 'b'])
    expect(
      dialogsOfAgent(threads, { sort: sort('tokensUsed', 'asc') }).map(
        (dialog) => dialog.id,
      ),
    ).toEqual(['a', 'b'])
  })

  it('без фильтра отдаёт ленту диалогов всех агентов с их id', () => {
    const sources = [
      {
        agentId: 'agent-1',
        threads: [
          thread({
            id: 'first-new',
            originator: agentOriginator,
            updatedAt: '2026-12-26T12:00:00.000Z',
          }),
          thread({
            id: 'sub',
            originator: agentOriginator,
            parentThreadId: 'first-new',
            updatedAt: '2026-12-26T13:00:00.000Z',
          }),
        ],
      },
      {
        agentId: 'agent-2',
        threads: [
          thread({
            id: 'second-old',
            originator: secondOriginator,
            updatedAt: '2026-12-26T09:00:00.000Z',
          }),
          thread({
            id: 'foreign',
            originator: 'local-ai-core:agent-3',
            updatedAt: '2026-12-26T14:00:00.000Z',
          }),
        ],
      },
    ]

    const feed = selectAgentDialogs(sources, {
      sort: sort('updatedAt', 'desc'),
    })

    expect(feed.map((dialog) => dialog.id)).toEqual(['first-new', 'second-old'])
    expect(feed.map((dialog) => dialog.agentId)).toEqual(['agent-1', 'agent-2'])
  })

  it('фильтрует ленту по переданному agentId', () => {
    const sources = [
      {
        agentId: 'agent-1',
        threads: [
          thread({ id: 'first', originator: agentOriginator, tokensUsed: 10 }),
        ],
      },
      {
        agentId: 'agent-2',
        threads: [
          thread({
            id: 'second',
            originator: secondOriginator,
            tokensUsed: 20,
          }),
        ],
      },
    ]

    const feed = selectAgentDialogs(sources, {
      agentId: 'agent-2',
      sort: sort('tokensUsed', 'desc'),
    })

    expect(feed.map((dialog) => dialog.id)).toEqual(['second'])
    expect(feed.map((dialog) => dialog.agentId)).toEqual(['agent-2'])
  })

  it('отдаёт страницу offset и limit после сортировки', () => {
    const sources = [
      {
        agentId: 'agent-1',
        threads: [
          thread({ id: 'a', originator: agentOriginator, tokensUsed: 100 }),
          thread({ id: 'c', originator: agentOriginator, tokensUsed: 200 }),
        ],
      },
      {
        agentId: 'agent-2',
        threads: [
          thread({ id: 'b', originator: secondOriginator, tokensUsed: 300 }),
        ],
      },
    ]

    const page = selectAgentDialogs(sources, {
      sort: sort('tokensUsed', 'desc'),
      offset: 1,
      limit: 2,
    })

    expect(page.map((dialog) => dialog.id)).toEqual(['c', 'a'])
  })

  it('страница за пределами ленты — пустой список, отрицательный offset — с начала', () => {
    const sources = [
      {
        agentId: 'agent-1',
        threads: [
          thread({ id: 'a', originator: agentOriginator, tokensUsed: 100 }),
          thread({ id: 'b', originator: agentOriginator, tokensUsed: 300 }),
        ],
      },
    ]

    expect(
      selectAgentDialogs(sources, {
        sort: sort('tokensUsed', 'desc'),
        offset: 10,
        limit: 5,
      }),
    ).toEqual([])
    expect(
      selectAgentDialogs(sources, {
        sort: sort('tokensUsed', 'desc'),
        offset: -5,
        limit: 1,
      }).map((dialog) => dialog.id),
    ).toEqual(['b'])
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
