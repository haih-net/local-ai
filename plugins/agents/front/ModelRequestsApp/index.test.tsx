import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchAgentDialogInferenceRequests } from '../api/agents'
import { ModelRequestsApp } from '.'

vi.mock('../api/agents', () => ({
  fetchAgentDialogInferenceRequests: vi.fn(),
}))

const mockedFetch = vi.mocked(fetchAgentDialogInferenceRequests)

describe('ModelRequestsApp', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockedFetch.mockResolvedValue([])
  })

  it('загружает запросы диалога по параметрам окна', async () => {
    mockedFetch.mockResolvedValueOnce([
      {
        id: 'inference-1',
        traceId: 'trace-01',
        createdAt: '2026-12-28T10:00:00.000Z',
        body: JSON.stringify({ model: 'gpt-5', input: 'Привет' }),
        turnId: 'turn-1',
        attempt: 1,
      },
    ])

    render(
      <ModelRequestsApp
        params={{ agentId: 'agent-main', sessionId: 'dialog-42' }}
      />,
    )

    expect(
      await screen.findByRole('heading', { name: 'Запрос 1 из 1' }),
    ).toBeInTheDocument()
    expect(mockedFetch).toHaveBeenCalledWith(
      'agent-main',
      'dialog-42',
      20,
      expect.any(AbortSignal),
    )
  })

  it('не загружает запросы, если окно открыто не из диалога', () => {
    render(<ModelRequestsApp />)

    expect(
      screen.getByText(/Откройте «Запросы к модели» кнопкой в окне диалога/),
    ).toBeInTheDocument()
    expect(mockedFetch).not.toHaveBeenCalled()
  })
})
