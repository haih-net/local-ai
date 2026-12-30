import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { TopPanelButton } from '.'

describe('TopPanelButton', () => {
  it('показывает подпись в title и сообщает об открытом меню через aria-pressed', () => {
    render(
      <TopPanelButton
        active
        icon={<span aria-hidden="true">◆</span>}
        label="Пуск"
      />,
    )

    const button = screen.getByRole('button', { name: 'Пуск' })
    expect(button).toHaveAttribute('title', 'Пуск')
    expect(button).toHaveAttribute('aria-pressed', 'true')
  })

  it('вызывает onPress по нажатию', async () => {
    const onPress = vi.fn()
    const user = userEvent.setup()

    render(
      <TopPanelButton
        icon={<span aria-hidden="true">◆</span>}
        label="Пуск"
        onPress={onPress}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Пуск' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })
})
