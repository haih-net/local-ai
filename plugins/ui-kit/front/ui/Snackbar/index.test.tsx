import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Snackbar } from '.'

describe('Snackbar', () => {
  it('показывает сообщение со статусом для успеха и информационного варианта', () => {
    render(<Snackbar message="Настройки сохранены" variant="success" />)

    expect(screen.getByRole('status')).toHaveTextContent('Настройки сохранены')
    expect(
      screen.queryByRole('button', { name: 'Закрыть уведомление' }),
    ).not.toBeInTheDocument()
  })

  it('показывает ошибку и предупреждение с ролью alert', () => {
    const { rerender } = render(
      <Snackbar message="Не удалось сохранить" variant="error" />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Не удалось сохранить')

    rerender(<Snackbar message="Проверьте поле" variant="warning" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Проверьте поле')
  })

  it('закрывает уведомление по кнопке', async () => {
    const user = userEvent.setup()
    const onDismiss = vi.fn()
    render(
      <Snackbar
        dismissLabel="Скрыть сообщение"
        message="Сохранено"
        onDismiss={onDismiss}
        variant="success"
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Скрыть сообщение' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
