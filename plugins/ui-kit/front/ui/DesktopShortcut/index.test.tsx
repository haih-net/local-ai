import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Settings } from 'lucide-react'
import { vi } from 'vitest'

import { DesktopShortcut } from '.'

describe('DesktopShortcut', () => {
  it('открывает приложение по нажатию', async () => {
    const onOpen = vi.fn()
    const user = userEvent.setup()

    render(
      <DesktopShortcut icon={<Settings />} label="Настройки" onOpen={onOpen} />,
    )
    await user.click(screen.getByRole('button', { name: 'Настройки' }))

    expect(onOpen).toHaveBeenCalledOnce()
  })
})
