import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  fetchAgentDialog,
  fetchAgentDialogInferenceRequests,
  fetchAgentDialogs,
} from './agents'
import type { AgentDialogSort } from './contracts'

interface GraphqlRequest {
  readonly query: string
  readonly variables: Record<string, unknown>
}

/** Подменяет fetch и возвращает переданный запрос GraphQL для проверки. */
const stubGraphql = (
  data: unknown,
): { readonly request: () => GraphqlRequest | undefined } => {
  let captured: GraphqlRequest | undefined

  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      captured = JSON.parse(String(init?.body)) as GraphqlRequest

      return new Response(JSON.stringify({ data }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }),
  )

  return { request: () => captured }
}

describe('api/agents', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('передаёт явную сортировку, limit и offset в запрос тредов агента', async () => {
    const dialogs = [
      {
        id: 'dialog-1',
        agentId: 'agent-1',
        title: 'Горячий тред',
        preview: 'Привет',
        createdAt: '2026-12-28T10:00:00.000Z',
        updatedAt: '2026-12-28T10:05:00.000Z',
        tokensUsed: 18400,
      },
    ]

    const { request } = stubGraphql({ agentDialogs: dialogs })

    await expect(
      fetchAgentDialogs(
        'agent-1',
        {
          field: 'TOKENS_USED',
          direction: 'ASC',
        },
        { limit: 50, offset: 100 },
      ),
    ).resolves.toEqual(dialogs)
    expect(request()?.query).toContain('$agentId: String\n')
    expect(request()?.query).toContain('$sort: AgentDialogSortInput!')
    expect(request()?.query).toContain('$offset: Int')
    expect(request()?.query).toContain('sort: $sort')
    expect(request()?.query).toContain('agentId')
    expect(request()?.query).toContain('tokensUsed')
    expect(request()?.variables).toEqual({
      agentId: 'agent-1',
      sort: { field: 'TOKENS_USED', direction: 'ASC' },
      limit: 50,
      offset: 100,
    })
  })

  it('без agentId запрашивает общую ленту тредов всех агентов', async () => {
    const { request } = stubGraphql({ agentDialogs: [] })

    await fetchAgentDialogs(
      undefined,
      { field: 'UPDATED_AT', direction: 'DESC' },
      { limit: 50, offset: 0 },
    )

    expect(request()?.variables).toEqual({
      sort: { field: 'UPDATED_AT', direction: 'DESC' },
      limit: 50,
      offset: 0,
    })
    expect(request()?.variables).not.toHaveProperty('agentId')
  })

  it('не отправляет запрос agentDialogs без сортировки', async () => {
    const { request } = stubGraphql({ agentDialogs: [] })

    await expect(
      fetchAgentDialogs('agent-1', undefined as unknown as AgentDialogSort, {
        limit: 50,
        offset: 0,
      }),
    ).rejects.toThrow('Запрос agentDialogs требует явную сортировку тредов')
    expect(request()).toBeUndefined()
  })

  it('загружает диалог вместе с историей сообщений', async () => {
    const { request } = stubGraphql({
      agentDialog: {
        id: 'dialog-1',
        title: null,
        preview: 'Привет',
        createdAt: '2026-12-28T10:00:00.000Z',
        updatedAt: '2026-12-28T10:00:05.000Z',
        messages: [
          {
            role: 'assistant',
            text: 'Ответ',
            createdAt: '2026-12-28T10:00:05.000Z',
          },
        ],
      },
    })

    await expect(
      fetchAgentDialog('agent-1', 'dialog-1'),
    ).resolves.toMatchObject({
      id: 'dialog-1',
      messages: [{ role: 'assistant', text: 'Ответ' }],
    })
    expect(request()?.query).not.toContain('debugRequests')
    expect(request()?.variables).toEqual({
      agentId: 'agent-1',
      dialogId: 'dialog-1',
    })
  })

  it('сообщает об отсутствии диалога', async () => {
    stubGraphql({ agentDialog: null })

    await expect(fetchAgentDialog('agent-1', 'missing-dialog')).rejects.toThrow(
      'Диалог missing-dialog не найден',
    )
  })

  it('загружает полные запросы диалога к модели с лимитом', async () => {
    const requests = [
      {
        id: 'inference-1',
        traceId: 'trace-1',
        createdAt: '2026-12-28T10:00:00.000Z',
        body: '{"model":"gpt-5"}',
        turnId: null,
        attempt: 1,
      },
    ]

    const { request } = stubGraphql({ agentDialogInferenceRequests: requests })

    await expect(
      fetchAgentDialogInferenceRequests('agent-1', 'dialog-1', 20),
    ).resolves.toEqual(requests)
    expect(request()?.query).toContain('agentDialogInferenceRequests')
    expect(request()?.variables).toEqual({
      agentId: 'agent-1',
      dialogId: 'dialog-1',
      limit: 20,
    })
  })

  it('не передаёт лимит запросов, если он не задан', async () => {
    const { request } = stubGraphql({ agentDialogInferenceRequests: [] })

    await expect(
      fetchAgentDialogInferenceRequests('agent-1', 'dialog-1'),
    ).resolves.toEqual([])
    expect(request()?.variables).toEqual({
      agentId: 'agent-1',
      dialogId: 'dialog-1',
    })
  })
})
