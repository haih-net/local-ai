import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchAgentDialog, fetchAgentDialogInferenceRequests } from './agents'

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
