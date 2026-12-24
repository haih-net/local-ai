import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

import { Button } from '.'

describe('Button', () => {
  it('передаёт нажатие пользовательскому обработчику', async () => {
    const onPress = vi.fn()
    const user = userEvent.setup()

    render(<Button onPress={onPress}>Создать</Button>)
    await user.click(screen.getByRole('button', { name: 'Создать' }))

    expect(onPress).toHaveBeenCalledOnce()
  })

  it('не запускает обработчик в недоступном состоянии', async () => {
    const onPress = vi.fn()
    const user = userEvent.setup()

    render(
      <Button isDisabled onPress={onPress}>
        Недоступно
      </Button>,
    )
    await user.click(screen.getByRole('button', { name: 'Недоступно' }))

    expect(onPress).not.toHaveBeenCalled()
  })
})
