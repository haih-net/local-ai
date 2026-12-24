import { describe, expect, it } from 'vitest'

import { AgentActivityBus } from './AgentActivityBus'

/** Создаёт минимальное событие шины с заданным диалогом. */
const publishEvent = (
  bus: AgentActivityBus,
  conversationId: string,
  text: string,
): void => {
  bus.publish({
    source: 'message',
    type: 'item.delta',
    providerId: 'core-codex',
    conversationId,
    invocationId: `inv-${conversationId}`,
    payload: { text },
  })
}

describe('AgentActivityBus', () => {
  it('отдаёт пропущенный хвост после указанной последовательности', () => {
    const bus = new AgentActivityBus()
    publishEvent(bus, 'window-1', 'раз')
    publishEvent(bus, 'window-2', 'два')
    publishEvent(bus, 'window-1', 'три')

    const tail = bus.list({ afterSequence: 1, conversationId: 'window-1' })

    expect(tail.map((event) => event.sequence)).toEqual([3])
    expect(tail[0]?.payload).toEqual({ text: 'три' })
  })

  it('подписывает только на новые события, оставляя историю для отдельной догрузки', () => {
    const bus = new AgentActivityBus()
    publishEvent(bus, 'window-1', 'старое')
    const received: number[] = []
    const unsubscribe = bus.subscribe((event) => received.push(event.sequence))
    publishEvent(bus, 'window-1', 'новое')
    unsubscribe()
    publishEvent(bus, 'window-1', 'после отписки')

    expect(received).toEqual([2])
    expect(
      bus.list({ afterSequence: 1 }).map((event) => event.sequence),
    ).toEqual([2, 3])
  })

  it('ограничивает историю и продолжает нумерацию после удаления старых событий', () => {
    const bus = new AgentActivityBus({ maxEvents: 2 })
    publishEvent(bus, 'window-1', 'первое')
    publishEvent(bus, 'window-1', 'второе')
    publishEvent(bus, 'window-1', 'третье')

    const history = bus.list({ afterSequence: 0 })

    expect(history.map((event) => event.sequence)).toEqual([2, 3])
    expect(
      bus.publish({
        source: 'message',
        type: 'progress',
        payload: { message: 'четвёртое' },
      }).sequence,
    ).toBe(4)
  })
})
