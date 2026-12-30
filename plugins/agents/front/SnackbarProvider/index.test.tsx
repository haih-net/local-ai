import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ComponentType, ReactNode } from 'react'
import type React from 'react'
import { useCallback } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { FrontPlugin } from '@local-ai/plugin-contracts/front'
import { themePlugin } from '../../../theme/front'
import { SnackbarProvider } from '.'
import type { SnackbarMessageOptions } from './interfaces'
import { agentsPlugin } from '../index'
import { useSnackbar } from '../useSnackbar'

interface TriggerProps {
  readonly text: string
  readonly options?: SnackbarMessageOptions
}

/** Показывает кнопку, добавляющую сообщение через контекст снекбара. */
const Trigger: React.FC<TriggerProps> = ({ text, options }) => {
  const snackbar = useSnackbar()

  /** Добавляет сообщение в очередь провайдера. */
  const handlePress = useCallback((): void => {
    snackbar?.addMessage(text, options)
  }, [options, snackbar, text])

  return (
    <button onClick={handlePress} type="button">
      Показать
    </button>
  )
}

/** Провайдер, зарегистрированный плагином: компонент и его приоритет. */
interface RegisteredTestProvider {
  readonly component: ComponentType<{ children: ReactNode }>
  readonly priority: number
}

/** Собирает root-провайдеры плагина через его публичный API активации. */
const collectProviders = async (
  plugin: FrontPlugin,
): Promise<readonly RegisteredTestProvider[]> => {
  const providers: RegisteredTestProvider[] = []

  await plugin.activate({
    registerRootProvider: (component, options) => {
      providers.push({ component, priority: options?.priority ?? 0 })
    },
    registerSystemApp: () => undefined,
    registerSystemShell: () => undefined,
    reportWarning: () => undefined,
  })

  return providers
}

describe('SnackbarProvider', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('показывает сообщения внутри провайдера темы, чтобы наследовать её токены', async () => {
    const agentsProviders = await collectProviders(agentsPlugin)
    const themeProviders = await collectProviders(themePlugin)
    const sortedProviders = [...agentsProviders, ...themeProviders].sort(
      (left, right) => left.priority - right.priority,
    )

    const trigger = <Trigger text="Настройки агента сохранены" />

    render(
      sortedProviders.reduceRight<ReactNode>((children, provider) => {
        const Provider = provider.component

        return <Provider>{children}</Provider>
      }, trigger),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Показать' }))

    const themeElement = document.querySelector('[data-theme]')
    expect(themeElement).not.toBeNull()
    expect(themeElement).toContainElement(
      screen.getByText('Настройки агента сохранены'),
    )
  })

  it('показывает сообщение из контекста и закрывает его по кнопке', () => {
    render(
      <SnackbarProvider>
        <Trigger
          text="Настройки агента сохранены"
          options={{ variant: 'success' }}
        />
      </SnackbarProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Показать' }))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Настройки агента сохранены',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Закрыть уведомление' }))
    expect(
      screen.queryByText('Настройки агента сохранены'),
    ).not.toBeInTheDocument()
  })

  it('автоматически скрывает сообщение по таймеру', () => {
    vi.useFakeTimers()
    render(
      <SnackbarProvider>
        <Trigger text="Сохранено" options={{ autoHideDuration: 1000 }} />
      </SnackbarProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Показать' }))
    expect(screen.getByText('Сохранено')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.queryByText('Сохранено')).not.toBeInTheDocument()
  })

  it('не скрывает сообщение с нулевым временем автоскрытия', () => {
    vi.useFakeTimers()
    render(
      <SnackbarProvider>
        <Trigger text="Важное" options={{ autoHideDuration: 0 }} />
      </SnackbarProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Показать' }))
    act(() => {
      vi.advanceTimersByTime(10000)
    })
    expect(screen.getByText('Важное')).toBeInTheDocument()
  })
})
