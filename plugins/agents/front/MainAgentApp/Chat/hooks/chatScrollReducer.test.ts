import { describe, expect, it } from 'vitest'

import { chatScrollReducer, initialChatScrollState } from './chatScrollReducer'
import type { ChatScrollState } from './chatScrollReducer'

/** Собирает состояние переписки с прокруткой для проверки сценариев. */
const scrolledState = (
  patch: Partial<ChatScrollState> = {},
): ChatScrollState => ({
  ...initialChatScrollState,
  atBottom: true,
  hasScroll: true,
  ...patch,
})

describe('chatScrollReducer', () => {
  it('останавливает следование на наведении и возобновляет его после ухода мыши без прокрутки', () => {
    const hovered = chatScrollReducer(scrolledState(), { type: 'pointerEnter' })

    expect(hovered.pointerInside).toBe(true)
    expect(hovered.autoScroll).toBe(true)

    const left = chatScrollReducer(hovered, { type: 'pointerLeave' })

    expect(left.pointerInside).toBe(false)
    expect(left.autoScroll).toBe(true)
  })

  it('оставляет следование выключенным, если во время наведения переписку прокрутили', () => {
    const hovered = chatScrollReducer(scrolledState(), { type: 'pointerEnter' })
    const scrolled = chatScrollReducer(hovered, {
      type: 'userScroll',
      atBottom: false,
      hasScroll: true,
    })

    expect(scrolled.autoScroll).toBe(false)
    expect(scrolled.scrolledWhileHover).toBe(true)

    const left = chatScrollReducer(scrolled, { type: 'pointerLeave' })

    expect(left.autoScroll).toBe(false)
    expect(left.scrolledWhileHover).toBe(false)
  })

  it('включает следование, если во время наведения переписку прокрутили до конца', () => {
    const hovered = chatScrollReducer(scrolledState({ atBottom: false }), {
      type: 'pointerEnter',
    })

    const scrolled = chatScrollReducer(hovered, {
      type: 'userScroll',
      atBottom: true,
      hasScroll: true,
    })

    expect(scrolled.autoScroll).toBe(true)

    const left = chatScrollReducer(scrolled, { type: 'pointerLeave' })

    expect(left.autoScroll).toBe(true)
  })

  it('отключает следование после прокрутки вверх и включает его на достижении конца', () => {
    const up = chatScrollReducer(scrolledState(), {
      type: 'userScroll',
      atBottom: false,
      hasScroll: true,
    })

    expect(up.autoScroll).toBe(false)
    expect(up.scrolledWhileHover).toBe(false)

    const down = chatScrollReducer(up, {
      type: 'userScroll',
      atBottom: true,
      hasScroll: true,
    })

    expect(down.autoScroll).toBe(true)
  })

  it('не считает прокруткой пользователя пересчёт положения без его действий', () => {
    const hovered = chatScrollReducer(scrolledState(), { type: 'pointerEnter' })
    const measured = chatScrollReducer(hovered, {
      type: 'measure',
      atBottom: false,
      hasScroll: true,
    })

    expect(measured.autoScroll).toBe(true)
    expect(measured.scrolledWhileHover).toBe(false)
    expect(measured.atBottom).toBe(false)

    expect(
      chatScrollReducer(measured, { type: 'pointerLeave' }).autoScroll,
    ).toBe(true)
  })

  it('возвращает следование при смене диалога', () => {
    const detached = scrolledState({ autoScroll: false, atBottom: false })
    const hovered = chatScrollReducer(detached, { type: 'pointerEnter' })
    const scrolled = chatScrollReducer(hovered, {
      type: 'userScroll',
      atBottom: false,
      hasScroll: true,
    })

    const reset = chatScrollReducer(scrolled, { type: 'reset' })

    expect(reset.autoScroll).toBe(true)
    expect(reset.scrolledWhileHover).toBe(false)
    expect(reset.pointerInside).toBe(true)
  })

  it('не меняет состояние на пересчёте с тем же положением прокрутки', () => {
    const state = scrolledState()

    expect(
      chatScrollReducer(state, {
        type: 'measure',
        atBottom: true,
        hasScroll: true,
      }),
    ).toBe(state)
  })
})
