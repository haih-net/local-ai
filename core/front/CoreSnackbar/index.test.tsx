import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

import { CoreSnackbar } from '.'

describe('CoreSnackbar', () => {
  it('показывает сообщение и передаёт нажатие закрытия', async () => {
    const onDismiss = vi.fn()
    const user = userEvent.setup()

    render(
      <CoreSnackbar onDismiss={onDismiss}>Плагин не загрузился</CoreSnackbar>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Плагин не загрузился')

    await user.click(screen.getByRole('button', { name: 'Скрыть' }))

    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('не показывает кнопку закрытия без обработчика', () => {
    render(<CoreSnackbar>Плагин не загрузился</CoreSnackbar>)

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
