import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { TriStateCheckbox } from '.'

describe('TriStateCheckbox', () => {
  it('показывает значение по умолчанию, пока выбор не сделан', () => {
    render(
      <TriStateCheckbox defaultValue onChange={vi.fn()} value={undefined}>
        Командная оболочка
      </TriStateCheckbox>,
    )

    expect(
      screen.getByRole('checkbox', { name: 'Командная оболочка' }),
    ).toBeChecked()
  })

  it('по клику проходит круг: по умолчанию, изменено, выбрано, по умолчанию', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    const { rerender } = render(
      <TriStateCheckbox defaultValue onChange={onChange} value={undefined}>
        Командная оболочка
      </TriStateCheckbox>,
    )

    const checkbox = screen.getByRole('checkbox', {
      name: 'Командная оболочка',
    })

    await user.click(checkbox)
    expect(onChange).toHaveBeenLastCalledWith(false)

    rerender(
      <TriStateCheckbox defaultValue onChange={onChange} value={false}>
        Командная оболочка
      </TriStateCheckbox>,
    )
    expect(checkbox).not.toBeChecked()

    await user.click(checkbox)
    expect(onChange).toHaveBeenLastCalledWith(true)

    rerender(
      <TriStateCheckbox defaultValue onChange={onChange} value={true}>
        Командная оболочка
      </TriStateCheckbox>,
    )
    expect(checkbox).toBeChecked()

    await user.click(checkbox)
    expect(onChange).toHaveBeenLastCalledWith(undefined)
  })

  it('без значения по умолчанию проходит круг: не выбрано, включено, выключено', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    const { rerender } = render(
      <TriStateCheckbox onChange={onChange} value={undefined}>
        Пауза
      </TriStateCheckbox>,
    )

    const checkbox = screen.getByRole('checkbox', { name: 'Пауза' })
    expect(checkbox).not.toBeChecked()

    await user.click(checkbox)
    expect(onChange).toHaveBeenLastCalledWith(true)

    rerender(
      <TriStateCheckbox onChange={onChange} value={true}>
        Пауза
      </TriStateCheckbox>,
    )

    await user.click(checkbox)
    expect(onChange).toHaveBeenLastCalledWith(false)

    rerender(
      <TriStateCheckbox onChange={onChange} value={false}>
        Пауза
      </TriStateCheckbox>,
    )

    await user.click(checkbox)
    expect(onChange).toHaveBeenLastCalledWith(undefined)
  })

  it('не переключается в недоступном состоянии', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()

    render(
      <TriStateCheckbox isDisabled onChange={onChange} value={undefined}>
        Командная оболочка
      </TriStateCheckbox>,
    )

    await user.click(screen.getByText('Командная оболочка'))

    expect(onChange).not.toHaveBeenCalled()
  })

  it('связывает пояснение с флажком через aria-describedby', () => {
    render(
      <>
        <TriStateCheckbox
          describedBy="tri-state-hint"
          onChange={vi.fn()}
          value={undefined}
        >
          Командная оболочка
        </TriStateCheckbox>
        <span id="tri-state-hint">Запускает команды в рабочем каталоге</span>
      </>,
    )

    expect(
      screen.getByRole('checkbox', { name: 'Командная оболочка' }),
    ).toHaveAccessibleDescription('Запускает команды в рабочем каталоге')
  })
})
