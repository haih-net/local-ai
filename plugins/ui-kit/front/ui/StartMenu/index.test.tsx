import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Info } from 'lucide-react'
import { vi } from 'vitest'

import { StartMenu } from '.'

const entries = [
  { id: 'about', label: 'О системе', icon: <Info /> },
  { id: 'settings', label: 'Настройки', icon: <Info /> },
]

describe('StartMenu', () => {
  it('передаёт выбранный пункт', async () => {
    const onSelect = vi.fn()
    const user = userEvent.setup()

    render(
      <StartMenu
        entries={entries}
        isOpen
        menuId="start-menu"
        onClose={vi.fn()}
        onSelect={onSelect}
        triggerId="start-trigger"
      />,
    )
    await user.click(screen.getByRole('menuitem', { name: 'Настройки' }))

    expect(onSelect).toHaveBeenCalledWith('settings')
  })

  it('закрывается по Escape', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()

    render(
      <StartMenu
        entries={entries}
        isOpen
        menuId="start-menu"
        onClose={onClose}
        onSelect={vi.fn()}
        triggerId="start-trigger"
      />,
    )
    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('перемещает фокус по меню и выбирает элемент с клавиатуры', async () => {
    const onSelect = vi.fn()
    const user = userEvent.setup()

    render(
      <StartMenu
        entries={entries}
        isOpen
        menuId="start-menu"
        onClose={vi.fn()}
        onSelect={onSelect}
        triggerId="start-trigger"
      />,
    )

    expect(screen.getByRole('menuitem', { name: 'О системе' })).toHaveFocus()
    await user.keyboard('{ArrowDown}{Enter}')

    expect(onSelect).toHaveBeenCalledWith('settings')
  })
})
