import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ExpandableText } from '.'

describe('ExpandableText', () => {
  it('обрезает длинный текст и раскрывает его по кнопке', async () => {
    const user = userEvent.setup()
    const text = 'А'.repeat(400)

    render(<ExpandableText text={text} />)

    expect(screen.getByText(`${'А'.repeat(360)}…`)).toBeInTheDocument()
    expect(screen.queryByText(text)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Показать полностью' }))

    expect(screen.getByText(text)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Свернуть' }))

    expect(screen.getByText(`${'А'.repeat(360)}…`)).toBeInTheDocument()
  })

  it('показывает короткий текст целиком без кнопки раскрытия', () => {
    render(<ExpandableText text="Привет" />)

    expect(screen.getByText('Привет')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Показать полностью' }),
    ).not.toBeInTheDocument()
  })

  it('открывает сущность по нажатию на текст, не мешая раскрытию', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    const text = 'Б'.repeat(300)

    render(<ExpandableText limit={200} onOpen={onOpen} text={text} />)

    await user.click(
      screen.getByRole('button', { name: `${'Б'.repeat(200)}…` }),
    )

    expect(onOpen).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Показать полностью' }))

    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(screen.getByText(text)).toBeInTheDocument()
  })
})
