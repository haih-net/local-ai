import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ThemeProvider } from '../ThemeProvider'
import { THEME_STORAGE_KEY } from '../ThemeProvider/storage'

import { SettingsApp } from '.'

describe('SettingsApp', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('переключает системную, светлую и тёмную темы и сохраняет выбор', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <ThemeProvider>
        <SettingsApp />
      </ThemeProvider>,
    )

    const root = container.querySelector<HTMLElement>('[data-theme-preference]')

    const systemOption = screen.getByRole('radio', { name: /Системная/ })
    const lightOption = screen.getByRole('radio', { name: /Светлая/ })
    const darkOption = screen.getByRole('radio', { name: /Тёмная/ })

    expect(systemOption).toBeChecked()
    expect(root).toHaveAttribute('data-theme-preference', 'system')

    await user.click(lightOption)

    expect(lightOption).toBeChecked()
    expect(root).toHaveAttribute('data-theme', 'light')
    expect(root).toHaveAttribute('data-theme-preference', 'light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')

    await user.click(darkOption)

    expect(darkOption).toBeChecked()
    expect(root).toHaveAttribute('data-theme', 'dark')
    expect(root).toHaveAttribute('data-theme-preference', 'dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    await user.click(systemOption)

    expect(systemOption).toBeChecked()
    expect(root).toHaveAttribute('data-theme-preference', 'system')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('system')
  })
})
