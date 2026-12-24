import type { AgentActivityEvent } from './contracts'
import { createAgentEventSseParser } from './sseParser'

/** Формирует SSE-кадр из события агента так же, как это делает сервер. */
const createFrame = (event: AgentActivityEvent): string =>
  `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`

const baseEvent: AgentActivityEvent = {
  sequence: 1,
  source: 'message',
  type: 'message.accepted',
  providerId: 'core-codex',
  conversationId: 'window-1',
  invocationId: 'inv-1',
  payload: { text: 'Привет' },
  createdAt: '2026-12-25T10:00:00.000Z',
}

describe('createAgentEventSseParser', () => {
  it('собирает событие из разбитого по границам чанка кадра и пропускает keepalive', () => {
    const events: AgentActivityEvent[] = []
    const parser = createAgentEventSseParser((event) => events.push(event))
    const frame = createFrame(baseEvent)

    parser.push(': keepalive\n\n')
    parser.push(frame.slice(0, 40))
    parser.push(frame.slice(40))

    expect(events).toEqual([baseEvent])
  })

  it('разбирает несколько событий из одного чанка и игнорирует неизвестные кадры', () => {
    const events: AgentActivityEvent[] = []
    const parser = createAgentEventSseParser((event) => events.push(event))
    const completed: AgentActivityEvent = {
      ...baseEvent,
      type: 'message.completed',
      sequence: 2,
      payload: { content: 'Готово' },
    }

    parser.push('data: {"служебный":"кадр"}\n\n')
    parser.push(`${createFrame(baseEvent)}${createFrame(completed)}`)
    parser.finish()

    expect(events).toEqual([baseEvent, completed])
  })

  it('пропускает событие token.usage с payload без потерь', () => {
    const events: AgentActivityEvent[] = []
    const parser = createAgentEventSseParser((event) => events.push(event))
    const usageEvent: AgentActivityEvent = {
      ...baseEvent,
      sequence: 2,
      type: 'token.usage',
      turnId: 'turn-1',
      payload: {
        turn: {
          inputTokens: 27_600,
          cachedInputTokens: 26_500,
          cacheWriteInputTokens: 0,
          outputTokens: 296,
          reasoningOutputTokens: 160,
          totalTokens: 27_896,
        },
        step: {
          inputTokens: 27_600,
          cachedInputTokens: 26_500,
          outputTokens: 296,
          totalTokens: 27_896,
        },
        context: { tokens: 27_600, window: 122_000, estimated: false },
      },
    }

    parser.push(createFrame(usageEvent))
    parser.finish()

    expect(events).toEqual([usageEvent])
  })
})
