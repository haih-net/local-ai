import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { DockButton } from '.'

describe('DockButton', () => {
  it('задаёт приложению title и показывает активность и запуск атрибутами', () => {
    render(
      <DockButton
        active
        icon={<span aria-hidden="true">◆</span>}
        label="Настройки"
        running
      />,
    )

    const button = screen.getByRole('button', { name: 'Настройки' })
    expect(button).toHaveAttribute('title', 'Настройки')
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(button).toHaveAttribute('data-running', 'true')
  })

  it('вызывает onPress по нажатию', async () => {
    const onPress = vi.fn()
    const user = userEvent.setup()

    render(
      <DockButton
        icon={<span aria-hidden="true">◆</span>}
        label="Настройки"
        onPress={onPress}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Настройки' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })
})
