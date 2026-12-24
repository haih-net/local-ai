import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import type { AgentTokenUsageView } from '../usage'
import { TokenUsage } from '.'

/** Расход хода с полным набором показателей из контракта token.usage. */
const fullTurnUsage: AgentTokenUsageView = {
  inputTokens: 27_600,
  cachedInputTokens: 26_500,
  cacheWriteInputTokens: 0,
  outputTokens: 296,
  reasoningOutputTokens: 160,
  totalTokens: 27_896,
}

describe('TokenUsage', () => {
  it('показывает контекст с процентом окна', () => {
    render(
      <TokenUsage
        content={{
          kind: 'context',
          context: { tokens: 27_600, window: 122_000, estimated: false },
        }}
      />,
    )

    expect(screen.getByText('Контекст')).toBeInTheDocument()
    expect(screen.getByText('27,6 тыс. / 122 тыс. (23%)')).toBeInTheDocument()
  })

  it('показывает только токены без известного окна', () => {
    render(
      <TokenUsage
        content={{
          kind: 'context',
          context: { tokens: 27_600, window: null, estimated: false },
        }}
      />,
    )

    expect(screen.getByText('27,6 тыс.')).toBeInTheDocument()
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
  })

  it('помечает локальную оценку контекста знаком приближения', () => {
    render(
      <TokenUsage
        content={{
          kind: 'context',
          context: { tokens: 12_400, window: 122_000, estimated: true },
        }}
      />,
    )

    expect(screen.getByText('≈ 12,4 тыс. / 122 тыс. (10%)')).toBeInTheDocument()
  })

  it('показывает расход хода вход / кеш / выход', () => {
    render(<TokenUsage content={{ kind: 'turn', usage: fullTurnUsage }} />)

    expect(screen.getByText('Расход хода')).toBeInTheDocument()
    expect(screen.getByText('27,6 тыс. / 26,5 тыс. / 296')).toBeInTheDocument()
  })

  it('не рисует блок без данных', () => {
    const { container } = render(<TokenUsage />)

    expect(container).toBeEmptyDOMElement()
  })

  it('открывает тултип с полными числами по наведению мыши', async () => {
    const user = userEvent.setup()
    render(<TokenUsage content={{ kind: 'turn', usage: fullTurnUsage }} />)

    const value = screen.getByText('27,6 тыс. / 26,5 тыс. / 296')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    await user.hover(value)

    const tooltip = screen.getByRole('tooltip')

    expect(tooltip).toHaveTextContent('Вход')
    expect(tooltip).toHaveTextContent('27 600')
    expect(tooltip).toHaveTextContent('Кеш')
    expect(tooltip).toHaveTextContent('26 500')
    expect(tooltip).toHaveTextContent('Запись в кеш')
    expect(tooltip).toHaveTextContent('Выход')
    expect(tooltip).toHaveTextContent('296')
    expect(tooltip).toHaveTextContent('Размышления')
    expect(tooltip).toHaveTextContent('160')
    expect(tooltip).toHaveTextContent('Всего')
    expect(tooltip).toHaveTextContent('27 896')
    expect(tooltip).toHaveTextContent('вход включает кеш; кеш — из них')

    await user.unhover(value)

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('опускает строки необязательных показателей без данных', async () => {
    const user = userEvent.setup()
    render(
      <TokenUsage
        content={{
          kind: 'turn',
          usage: {
            inputTokens: 100,
            cachedInputTokens: 0,
            outputTokens: 5,
            totalTokens: 105,
          },
        }}
      />,
    )

    await user.hover(screen.getByText('100 / 0 / 5'))

    const tooltip = screen.getByRole('tooltip')

    expect(tooltip).not.toHaveTextContent('Запись в кеш')
    expect(tooltip).not.toHaveTextContent('Размышления')
  })

  it('открывает тултип контекста с клавиатуры и закрывает по Escape', async () => {
    const user = userEvent.setup()
    render(
      <TokenUsage
        content={{
          kind: 'context',
          context: { tokens: 27_600, window: 122_000, estimated: false },
        }}
      />,
    )

    await user.tab()

    const tooltip = screen.getByRole('tooltip')

    expect(tooltip).toHaveTextContent('27 600')
    expect(tooltip).toHaveTextContent('122 000')
    expect(tooltip).toHaveTextContent('23%')

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
})
