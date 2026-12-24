import { afterEach, describe, expect, it, vi } from 'vitest'

import { cancelAgentMessage, resumeAgentMessage } from './agentStream'

describe('agentStream', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('подключается к журналу вызова с указанной позиции sequence', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          'data: {"sequence":2,"source":"message","type":"message.completed","payload":{"content":"Готово"},"createdAt":"2026-12-26T00:00:00.000Z"}\n\n',
          { status: 200, headers: { 'content-type': 'text/event-stream' } },
        ),
    )

    vi.stubGlobal('fetch', fetchMock)
    const received: string[] = []

    await resumeAgentMessage('inv/1', 5, {
      onEvent: (event) => received.push(event.type),
    })

    expect(fetchMock).toHaveBeenCalledWith(
      '/agents/invocations/inv%2F1/stream?afterSequence=5',
      expect.objectContaining({
        method: 'GET',
        headers: { accept: 'text/event-stream' },
      }),
    )
    expect(received).toEqual(['message.completed'])
  })

  it('возвращает статус отдельной команды отмены в доменном регистре', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: { cancelAgentMessage: { id: 'inv-1', status: 'CANCELLED' } },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    )

    vi.stubGlobal('fetch', fetchMock)

    await expect(cancelAgentMessage('inv-1')).resolves.toBe('cancelled')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/graphql',
      expect.objectContaining({ method: 'POST' }),
    )
  })
})
