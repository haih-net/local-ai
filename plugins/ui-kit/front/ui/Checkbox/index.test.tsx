import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

import { Checkbox } from '.'

describe('Checkbox', () => {
  it('показывает подпись и отмеченное состояние', () => {
    render(
      <Checkbox isSelected onChange={vi.fn()}>
        Отладка запросов
      </Checkbox>,
    )

    expect(
      screen.getByRole('checkbox', { name: 'Отладка запросов' }),
    ).toBeChecked()
  })

  it('передаёт переключение пользовательскому обработчику', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()

    render(
      <Checkbox isSelected={false} onChange={onChange}>
        Отладка запросов
      </Checkbox>,
    )

    await user.click(screen.getByText('Отладка запросов'))

    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('не переключается в недоступном состоянии', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()

    render(
      <Checkbox isDisabled isSelected={false} onChange={onChange}>
        Отладка запросов
      </Checkbox>,
    )

    await user.click(screen.getByText('Отладка запросов'))

    expect(onChange).not.toHaveBeenCalled()
  })

  it('связывает пояснение с флажком через aria-describedby', () => {
    render(
      <>
        <Checkbox describedBy="checkbox-hint" isSelected onChange={vi.fn()}>
          Отладка запросов
        </Checkbox>
        <span id="checkbox-hint">Записывает полный запрос к модели</span>
      </>,
    )

    expect(
      screen.getByRole('checkbox', { name: 'Отладка запросов' }),
    ).toHaveAccessibleDescription('Записывает полный запрос к модели')
  })
})
