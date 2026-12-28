import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

import { Popover } from '.'

/** Отображает тестовую кнопку-триггер с пояснением. */
const renderPopover = (props?: {
  readonly isOpen?: boolean
  readonly isDisabled?: boolean
  readonly onOpenChange?: (isOpen: boolean) => void
}) =>
  render(
    <Popover
      isDisabled={props?.isDisabled}
      isOpen={props?.isOpen}
      label="Подсказка"
      onOpenChange={props?.onOpenChange}
      trigger={<span>?</span>}
    >
      Текст подсказки
    </Popover>,
  )

describe('Popover', () => {
  it('открывает панель по клику на кнопку-триггер', async () => {
    const user = userEvent.setup()
    renderPopover()

    const trigger = screen.getByRole('button', { name: 'Подсказка' })

    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await user.click(trigger)

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('dialog', { name: 'Подсказка' })).toHaveTextContent(
      'Текст подсказки',
    )
    expect(trigger.getAttribute('aria-controls')).toBe(
      screen.getByRole('dialog', { name: 'Подсказка' }).id,
    )
  })

  it('закрывает панель при клике вне её области', async () => {
    const user = userEvent.setup()
    renderPopover()

    await user.click(screen.getByRole('button', { name: 'Подсказка' }))
    await user.click(document.body)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('закрывает панель по Escape и возвращает фокус на триггер', async () => {
    const user = userEvent.setup()
    renderPopover()

    const trigger = screen.getByRole('button', { name: 'Подсказка' })

    await user.click(trigger)
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('не открывает панель недоступной кнопкой', async () => {
    const user = userEvent.setup()
    renderPopover({ isDisabled: true })

    await user.click(screen.getByRole('button', { name: 'Подсказка' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('сообщает управляемому родителю о смене состояния', async () => {
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    renderPopover({ isOpen: false, onOpenChange })

    await user.click(screen.getByRole('button', { name: 'Подсказка' }))

    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
