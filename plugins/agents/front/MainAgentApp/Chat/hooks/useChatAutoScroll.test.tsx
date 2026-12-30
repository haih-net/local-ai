import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useChatAutoScroll } from './useChatAutoScroll'

const CLIENT_HEIGHT = 100

/** Стенд с зоной прокрутки переписки, который отдаёт управление хуку автопрокрутки. */
const ChatAutoScrollHarness: React.FC<{
  readonly content: string
  readonly resetKey?: string
}> = ({ content, resetKey = 'dialog' }) => {
  const {
    containerRef,
    isAwayFromBottom,
    isFollowing,
    handleScroll,
    handleMouseEnter,
    handleMouseLeave,
    scrollToBottom,
  } = useChatAutoScroll({ content, resetKey })

  return (
    <div>
      <div data-testid="toolbar">Шапка диалога</div>
      <div
        data-testid="messages"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onScroll={handleScroll}
        ref={containerRef}
      />
      <div data-testid="composer">Поле ввода</div>
      <p data-testid="following">{isFollowing ? 'следует' : 'не следует'}</p>
      {isAwayFromBottom ? (
        <button onClick={scrollToBottom} type="button">
          Вниз
        </button>
      ) : null}
    </div>
  )
}

/**
 * Задаёт раскладку зоны прокрутки: jsdom не считает высоты и не ограничивает
 * положение прокрутки, поэтому `scrollTop` зажимается как в браузере.
 */
const setScrollLayout = (
  element: HTMLElement,
  scrollHeight: () => number,
): void => {
  let scrollTop = 0
  const bottom = (): number => Math.max(0, scrollHeight() - CLIENT_HEIGHT)

  Object.defineProperty(element, 'scrollHeight', {
    configurable: true,
    get: scrollHeight,
  })
  Object.defineProperty(element, 'clientHeight', {
    configurable: true,
    get: () => CLIENT_HEIGHT,
  })
  Object.defineProperty(element, 'scrollTop', {
    configurable: true,
    get: () => scrollTop,
    set: (value: number) => {
      scrollTop = Math.min(Math.max(value, 0), bottom())
    },
  })
}

/** Отдаёт зону прокрутки переписки из стенда. */
const getMessages = (): HTMLElement => screen.getByTestId('messages')

/** Показывает, следует ли переписка за новыми сообщениями. */
const isFollowingContent = (): boolean =>
  screen.getByTestId('following').textContent === 'следует'

describe('useChatAutoScroll', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('прокручивает переписку вниз при новом содержимом, пока следование включено', () => {
    let scrollHeight = 500
    const { rerender } = render(<ChatAutoScrollHarness content="раз" />)
    const messages = getMessages()

    setScrollLayout(messages, () => scrollHeight)
    rerender(<ChatAutoScrollHarness content="два" />)

    expect(messages.scrollTop).toBe(400)

    scrollHeight = 700
    rerender(<ChatAutoScrollHarness content="три" />)

    expect(messages.scrollTop).toBe(600)
  })

  it('продолжает следование, если мышь навели и убрали без прокрутки переписки', async () => {
    let scrollHeight = 500
    const user = userEvent.setup()
    const { rerender } = render(<ChatAutoScrollHarness content="раз" />)
    const messages = getMessages()

    setScrollLayout(messages, () => scrollHeight)
    rerender(<ChatAutoScrollHarness content="два" />)

    await user.hover(messages)

    scrollHeight = 700
    rerender(<ChatAutoScrollHarness content="три" />)

    expect(messages.scrollTop).toBe(400)

    await user.unhover(messages)

    expect(isFollowingContent()).toBe(true)
    expect(messages.scrollTop).toBe(600)

    scrollHeight = 900
    rerender(<ChatAutoScrollHarness content="четыре" />)

    expect(messages.scrollTop).toBe(800)
  })

  it('оставляет следование выключенным, если под мышью переписку прокрутили вверх', async () => {
    let scrollHeight = 500
    const user = userEvent.setup()
    const { rerender } = render(<ChatAutoScrollHarness content="раз" />)
    const messages = getMessages()

    setScrollLayout(messages, () => scrollHeight)
    rerender(<ChatAutoScrollHarness content="два" />)

    await user.hover(messages)
    messages.scrollTop = 150
    fireEvent.scroll(messages)
    await user.unhover(messages)

    expect(isFollowingContent()).toBe(false)

    scrollHeight = 700
    rerender(<ChatAutoScrollHarness content="три" />)

    expect(messages.scrollTop).toBe(150)
  })

  it('оставляет следование выключенным, если под мышью переписку прокрутили вниз не до конца', async () => {
    let scrollHeight = 700
    const user = userEvent.setup()
    const { rerender } = render(<ChatAutoScrollHarness content="раз" />)
    const messages = getMessages()

    setScrollLayout(messages, () => scrollHeight)
    rerender(<ChatAutoScrollHarness content="два" />)

    messages.scrollTop = 100
    fireEvent.scroll(messages)
    messages.scrollTop = 400
    fireEvent.scroll(messages)
    await user.hover(messages)
    messages.scrollTop = 500
    fireEvent.scroll(messages)
    await user.unhover(messages)

    expect(isFollowingContent()).toBe(false)

    scrollHeight = 900
    rerender(<ChatAutoScrollHarness content="три" />)

    expect(messages.scrollTop).toBe(500)
  })

  it('возобновляет следование, если под мышью переписку прокрутили до конца', async () => {
    let scrollHeight = 500
    const user = userEvent.setup()
    const { rerender } = render(<ChatAutoScrollHarness content="раз" />)
    const messages = getMessages()

    setScrollLayout(messages, () => scrollHeight)
    rerender(<ChatAutoScrollHarness content="два" />)

    await user.hover(messages)
    messages.scrollTop = 150
    fireEvent.scroll(messages)
    messages.scrollTop = scrollHeight - CLIENT_HEIGHT
    fireEvent.scroll(messages)
    await user.unhover(messages)

    expect(isFollowingContent()).toBe(true)

    scrollHeight = 700
    rerender(<ChatAutoScrollHarness content="три" />)

    expect(messages.scrollTop).toBe(600)
  })

  it('отключает следование после прокрутки вверх и возвращает его на достижении конца', () => {
    let scrollHeight = 500
    const { rerender } = render(<ChatAutoScrollHarness content="раз" />)
    const messages = getMessages()

    setScrollLayout(messages, () => scrollHeight)
    rerender(<ChatAutoScrollHarness content="два" />)

    messages.scrollTop = 150
    fireEvent.scroll(messages)

    expect(isFollowingContent()).toBe(false)

    scrollHeight = 700
    rerender(<ChatAutoScrollHarness content="три" />)

    expect(messages.scrollTop).toBe(150)

    messages.scrollTop = scrollHeight - CLIENT_HEIGHT
    fireEvent.scroll(messages)

    expect(isFollowingContent()).toBe(true)

    scrollHeight = 900
    rerender(<ChatAutoScrollHarness content="четыре" />)

    expect(messages.scrollTop).toBe(800)
  })

  it('возвращает следование при смене диалога', async () => {
    let scrollHeight = 500
    const user = userEvent.setup()
    const { rerender } = render(<ChatAutoScrollHarness content="раз" />)
    const messages = getMessages()

    setScrollLayout(messages, () => scrollHeight)
    rerender(<ChatAutoScrollHarness content="два" />)

    await user.hover(messages)
    messages.scrollTop = 150
    fireEvent.scroll(messages)
    await user.unhover(messages)

    scrollHeight = 700
    rerender(<ChatAutoScrollHarness content="три" resetKey="другой" />)

    expect(isFollowingContent()).toBe(true)
    expect(messages.scrollTop).toBe(600)
  })

  it('не показывает кнопку «вниз», когда прокручивать нечего', () => {
    const { rerender } = render(<ChatAutoScrollHarness content="раз" />)
    const messages = getMessages()

    setScrollLayout(messages, () => CLIENT_HEIGHT)
    rerender(<ChatAutoScrollHarness content="два" />)

    expect(screen.queryByRole('button', { name: 'Вниз' })).toBeNull()
  })

  it('показывает кнопку «вниз» при прокрутке вверх и прячет её внизу переписки', () => {
    const scrollHeight = 500
    const { rerender } = render(<ChatAutoScrollHarness content="раз" />)
    const messages = getMessages()

    setScrollLayout(messages, () => scrollHeight)
    rerender(<ChatAutoScrollHarness content="два" />)

    messages.scrollTop = 150
    fireEvent.scroll(messages)

    expect(screen.getByRole('button', { name: 'Вниз' })).toBeInTheDocument()

    messages.scrollTop = scrollHeight - CLIENT_HEIGHT
    fireEvent.scroll(messages)

    expect(screen.queryByRole('button', { name: 'Вниз' })).toBeNull()
  })

  it('плавно прокручивает переписку вниз за 0.3 с по кнопке и возвращает следование', () => {
    vi.useFakeTimers()

    let scrollHeight = 1000
    const { rerender } = render(<ChatAutoScrollHarness content="раз" />)
    const messages = getMessages()

    setScrollLayout(messages, () => scrollHeight)
    rerender(<ChatAutoScrollHarness content="два" />)

    messages.scrollTop = 200
    fireEvent.scroll(messages)

    fireEvent.click(screen.getByRole('button', { name: 'Вниз' }))

    act(() => {
      vi.advanceTimersByTime(150)
    })

    expect(messages.scrollTop).toBeGreaterThan(200)
    expect(messages.scrollTop).toBeLessThan(scrollHeight - CLIENT_HEIGHT)

    act(() => {
      vi.advanceTimersByTime(200)
    })

    expect(messages.scrollTop).toBe(scrollHeight - CLIENT_HEIGHT)
    expect(screen.queryByRole('button', { name: 'Вниз' })).toBeNull()
    expect(isFollowingContent()).toBe(true)

    scrollHeight = 1200
    rerender(<ChatAutoScrollHarness content="три" />)

    expect(messages.scrollTop).toBe(1100)
  })
})
