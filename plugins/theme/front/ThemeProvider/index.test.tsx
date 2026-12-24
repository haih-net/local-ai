import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useCallback } from 'react'

import { useTheme } from '../useTheme'

import { ThemeProvider } from '.'
import { THEME_STORAGE_KEY } from './storage'

/** Устанавливает управляемую реализацию matchMedia для проверки системной темы. */
const installMatchMedia = (initialDark: boolean) => {
  const listeners = new Set<(event: MediaQueryListEvent) => void>()
  const mediaQueryList = {
    matches: initialDark,
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addEventListener: (
      _event: string,
      listener: EventListenerOrEventListenerObject,
    ): void => {
      if (typeof listener === 'function') {
        listeners.add(listener as (event: MediaQueryListEvent) => void)
      }
    },
    removeEventListener: (
      _event: string,
      listener: EventListenerOrEventListenerObject,
    ): void => {
      if (typeof listener === 'function') {
        listeners.delete(listener as (event: MediaQueryListEvent) => void)
      }
    },
    addListener: (): void => undefined,
    removeListener: (): void => undefined,
    dispatchEvent: (): boolean => true,
  } as unknown as MediaQueryList

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (): MediaQueryList => mediaQueryList,
  })

  return {
    change: (isDark: boolean): void => {
      Object.defineProperty(mediaQueryList, 'matches', {
        configurable: true,
        value: isDark,
      })
      const event = { matches: isDark } as MediaQueryListEvent
      listeners.forEach((listener) => listener(event))
    },
  }
}

/** Показывает состояние темы и предоставляет кнопки её изменения. */
const ThemeProbe = () => {
  const { preference, resolvedTheme, setPreference } = useTheme()

  /** Выбирает светлую тему. */
  const selectLightTheme = useCallback(
    () => setPreference('light'),
    [setPreference],
  )

  /** Возвращает системную тему. */
  const selectSystemTheme = useCallback(
    () => setPreference('system'),
    [setPreference],
  )

  return (
    <>
      <span data-testid="preference">{preference}</span>
      <span data-testid="resolved-theme">{resolvedTheme.id}</span>
      <button type="button" onClick={selectLightTheme}>
        Светлая
      </button>
      <button type="button" onClick={selectSystemTheme}>
        Системная
      </button>
    </>
  )
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('по умолчанию следует системной теме и реагирует на её изменение', () => {
    const media = installMatchMedia(false)
    const { container } = render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )

    const root = container.querySelector<HTMLElement>('[data-theme-preference]')

    expect(screen.getByTestId('preference')).toHaveTextContent('system')
    expect(root).toHaveAttribute('data-theme', 'light')
    expect(document.documentElement.style.colorScheme).toBe('light')

    act(() => media.change(true))

    expect(root).toHaveAttribute('data-theme', 'dark')
    expect(screen.getByTestId('resolved-theme')).toHaveTextContent('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
  })

  it('сохраняет явный выбор и применяет его после повторного монтирования', async () => {
    installMatchMedia(true)
    const user = userEvent.setup()
    const firstRender = render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Светлая' }))

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(firstRender.container.querySelector('[data-theme]')).toHaveAttribute(
      'data-theme',
      'light',
    )

    firstRender.unmount()

    const secondRender = render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )

    const root =
      secondRender.container.querySelector<HTMLElement>('[data-theme]')

    expect(screen.getByTestId('preference')).toHaveTextContent('light')
    expect(root).toHaveAttribute('data-theme', 'light')
    expect(root?.style.getPropertyValue('--local-ai-color-surface')).toBe(
      '#fffdfc',
    )
    expect(root?.style.getPropertyValue('--local-ai-color-desktop')).toBe(
      '#542249',
    )
  })

  it('при явном выборе не зависит от системной темы', async () => {
    const media = installMatchMedia(true)
    const user = userEvent.setup()
    const { container } = render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )

    const root = container.querySelector<HTMLElement>('[data-theme]')

    await user.click(screen.getByRole('button', { name: 'Светлая' }))
    act(() => media.change(false))
    act(() => media.change(true))

    expect(root).toHaveAttribute('data-theme', 'light')
  })
})
