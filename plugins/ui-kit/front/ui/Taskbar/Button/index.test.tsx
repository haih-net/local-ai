import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Info } from 'lucide-react'
import { vi } from 'vitest'

import { Taskbar } from '..'
import { TaskbarButton } from '.'

describe('TaskbarButton', () => {
  it('показывает активное приложение и передаёт нажатие', async () => {
    const onPress = vi.fn()
    const user = userEvent.setup()

    render(
      <Taskbar>
        <TaskbarButton
          active
          icon={<Info />}
          label="О системе"
          onPress={onPress}
        />
      </Taskbar>,
    )

    const button = screen.getByRole('button', { name: 'О системе' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    await user.click(button)
    expect(onPress).toHaveBeenCalledOnce()
  })
})
