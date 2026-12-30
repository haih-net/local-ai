import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

import { MainAgentAppChatScrollDown } from '.'

describe('MainAgentAppChatScrollDown', () => {
  it('передаёт нажатие круглой икон-кнопки обработчику прокрутки', async () => {
    const onPress = vi.fn()
    const user = userEvent.setup()

    render(<MainAgentAppChatScrollDown onPress={onPress} />)

    const button = screen.getByRole('button', {
      name: 'Прокрутить переписку вниз',
    })

    expect(button).toHaveAttribute('data-round', 'true')

    await user.click(button)

    expect(onPress).toHaveBeenCalledOnce()
  })
})
