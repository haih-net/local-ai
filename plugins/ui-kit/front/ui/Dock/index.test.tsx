import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Dock } from '.'

describe('Dock', () => {
  it('показывает навигационную область дока с переданными кнопками', () => {
    render(
      <Dock label="Приложения">
        <button type="button">Настройки</button>
      </Dock>,
    )

    const dock = screen.getByRole('navigation', { name: 'Приложения' })
    expect(dock).toContainElement(
      screen.getByRole('button', { name: 'Настройки' }),
    )
  })
})
