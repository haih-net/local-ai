import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { vi } from 'vitest'

import type {
  FrontPluginEntry,
  FrontPluginModule,
  SystemShellProps,
} from '../../contracts/front'
import { FrontPluginHost } from '.'

/** Создаёт манифест плагина для изолированного теста загрузчика. */
const createManifest = (id: string, name: string) =>
  ({
    schemaVersion: 1,
    id,
    name,
    version: '1.0.0',
    dependencies: [],
  }) as const

/** Создаёт плагин оболочки, который выводит рабочий стол вместо настоящего shell. */
const createShellEntry = (): FrontPluginEntry => {
  const TestShell = (_props: SystemShellProps): ReactNode => (
    <main>Рабочий стол</main>
  )

  return {
    manifest: createManifest('shell', 'Оболочка'),
    load: async () => ({
      default: {
        id: 'shell',
        activate: ({ registerSystemShell }) => {
          registerSystemShell(TestShell)
        },
      },
    }),
  }
}

/** Создаёт плагин оболочки, который падает уже во время первого рендера. */
const createFailingShellEntry = (): FrontPluginEntry => {
  const FailingShell = (_props: SystemShellProps): ReactNode => {
    throw new Error('shell невозможно отрисовать')
  }

  return {
    manifest: createManifest('broken-shell', 'Сломанная оболочка'),
    load: async () => ({
      default: {
        id: 'broken-shell',
        activate: ({ registerSystemShell }) => {
          registerSystemShell(FailingShell)
        },
      },
    }),
  }
}

/** Создаёт плагин, который не проходит активацию и возвращает ошибку в снимок. */
const createFailingEntry = (): FrontPluginEntry => ({
  manifest: createManifest('broken', 'Сломанный плагин'),
  load: async () => ({
    default: {
      id: 'broken',
      activate: () => {
        throw new Error('модуль не активировался')
      },
    },
  }),
})

describe('FrontPluginHost', () => {
  it('показывает общий скелетон, пока интерфейсные модули загружаются', () => {
    const pendingModule = new Promise<FrontPluginModule>(() => undefined)

    render(
      <FrontPluginHost
        entries={[
          {
            manifest: createManifest('pending', 'Загружаемый плагин'),
            load: () => pendingModule,
          },
        ]}
      />,
    )

    expect(
      screen.getByRole('status', { name: 'Загрузка интерфейса' }),
    ).toBeInTheDocument()
  })

  it('показывает интерфейс после загрузки модулей', async () => {
    render(<FrontPluginHost entries={[createShellEntry()]} />)

    expect(await screen.findByText('Рабочий стол')).toBeInTheDocument()
    expect(
      screen.queryByRole('status', { name: 'Загрузка интерфейса' }),
    ).not.toBeInTheDocument()
  })

  it('показывает ошибку рендера оболочки в уведомлении без безопасного режима', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)

    try {
      render(<FrontPluginHost entries={[createFailingShellEntry()]} />)

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('shell невозможно отрисовать')
      expect(screen.queryByText(/безопасный режим/i)).not.toBeInTheDocument()
    } finally {
      consoleError.mockRestore()
    }
  })

  it('показывает ошибку загрузки модуля в снекбаре и сохраняет остальной интерфейс', async () => {
    render(
      <FrontPluginHost entries={[createShellEntry(), createFailingEntry()]} />,
    )

    expect(await screen.findByText('Рабочий стол')).toBeInTheDocument()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('модуль не активировался')
  })

  it('скрывает уведомление о сбое модуля по кнопке', async () => {
    const user = userEvent.setup()

    render(
      <FrontPluginHost entries={[createShellEntry(), createFailingEntry()]} />,
    )

    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Скрыть' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Рабочий стол')).toBeInTheDocument()
  })
})
