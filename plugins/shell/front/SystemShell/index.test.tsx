import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type React from 'react'
import { useCallback } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { openSystemApp } from '@local-ai/plugin-contracts/front'
import type { SystemAppComponentProps } from '@local-ai/plugin-contracts/front'

import type { SystemAppDefinition } from './interfaces'
import { SystemShell } from '.'

/** Показывает тестовое содержимое системного приложения. */
const TestApp: React.FC<SystemAppComponentProps> = () => (
  <p>Содержимое приложения</p>
)

/** Показывает параметр agentId, переданный окну агента. */
const AgentTestApp: React.FC<SystemAppComponentProps> = ({ params }) => (
  <p>{`Агент: ${params?.agentId ?? 'нет'}`}</p>
)

/** Открывает окно агента через публичный обработчик оболочки. */
const AgentOpenerApp: React.FC<SystemAppComponentProps> = ({
  openAgentWindow,
}) => {
  /** Передаёт оболочке запрос открыть второго агента. */
  const handleOpen = useCallback((): void => {
    openAgentWindow?.('agent-2', 'Второй агент')
  }, [openAgentWindow])

  return (
    <button onClick={handleOpen} type="button">
      Открыть второго
    </button>
  )
}

/** Заменяет значок системного приложения в изолированном тесте оболочки. */
const TestIcon: React.FC = () => <span aria-hidden="true">◆</span>

/** Имитирует приложение с ошибкой рендера, не затрагивая оболочку. */
const BrokenApp: React.FC = () => {
  throw new Error('ошибка приложения')
}

const apps: readonly SystemAppDefinition[] = [
  {
    id: 'about',
    sourcePluginId: 'about',
    title: 'О системе',
    description: 'Тестовое приложение о системе',
    icon: TestIcon,
    component: TestApp,
    order: Number.MAX_SAFE_INTEGER,
  },
  {
    id: 'settings',
    sourcePluginId: 'settings',
    title: 'Настройки',
    description: 'Тестовое приложение настроек',
    icon: TestIcon,
    component: TestApp,
  },
]

/** Игнорирует ошибку приложения в изолированном тесте оболочки. */
const ignorePluginError = (): void => undefined

/** Монтирует оболочку с приложениями, переданными через контракт ядра. */
const renderSystemShell = (
  extendedApps: readonly SystemAppDefinition[] = apps,
) =>
  render(
    <SystemShell apps={extendedApps} reportPluginError={ignorePluginError} />,
  )

describe('SystemShell', () => {
  it('показывает верхнюю панель, док приложений и не показывает ярлыки рабочего стола', () => {
    renderSystemShell()

    const topPanel = screen.getByRole('banner', { name: 'Системная панель' })
    const startButton = within(topPanel).getByRole('button', { name: 'Пуск' })
    expect(startButton).toHaveAttribute('title', 'Пуск')
    expect(startButton).toHaveTextContent('')
    expect(
      within(topPanel).getByRole('group', { name: 'Таск-менеджер' }),
    ).toBeInTheDocument()

    const dock = screen.getByRole('navigation', { name: 'Приложения' })
    const dockButtons = within(dock).getAllByRole('button')

    expect(dockButtons.map((button) => button.getAttribute('title'))).toEqual([
      'Настройки',
      'О системе',
    ])
    expect(
      screen.queryByRole('button', { name: 'Создать ярлык' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText('Ярлыки рабочего стола'),
    ).not.toBeInTheDocument()
  })

  it('ставит пункты меню из модулей в начале, а «О системе» — внизу', async () => {
    const user = userEvent.setup()
    renderSystemShell()

    await user.click(screen.getByRole('button', { name: 'Пуск' }))
    const menuItems = screen.getAllByRole('menuitem')
    expect(menuItems[0]).toHaveTextContent('Настройки')
    expect(menuItems.at(-1)).toHaveTextContent('О системе')
  })

  it('запускает приложение из меню Пуск и следит за ним в доке', async () => {
    const user = userEvent.setup()
    renderSystemShell()

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Пуск' }))
    await user.click(screen.getByRole('menuitem', { name: /Настройки/ }))

    expect(
      screen.getByRole('dialog', { name: 'Настройки' }),
    ).toBeInTheDocument()

    const settingsButton = screen.getByRole('button', { name: 'Настройки' })
    expect(settingsButton).toHaveAttribute('aria-pressed', 'true')
    expect(settingsButton).toHaveAttribute('data-running', 'true')

    await user.click(settingsButton)
    expect(
      screen.queryByRole('dialog', { name: 'Настройки' }),
    ).not.toBeInTheDocument()

    await user.click(settingsButton)
    expect(
      screen.getByRole('dialog', { name: 'Настройки' }),
    ).toBeInTheDocument()
  })

  it('закрывает приложение и убирает отметку запуска в доке', async () => {
    const user = userEvent.setup()
    renderSystemShell()

    await user.click(screen.getByRole('button', { name: 'Пуск' }))
    await user.click(screen.getByRole('menuitem', { name: /Настройки/ }))

    const settingsWindow = screen.getByRole('dialog', { name: 'Настройки' })
    await user.click(
      within(settingsWindow).getByRole('button', { name: 'Закрыть' }),
    )

    expect(
      screen.queryByRole('dialog', { name: 'Настройки' }),
    ).not.toBeInTheDocument()
    const settingsButton = screen.getByRole('button', { name: 'Настройки' })
    expect(settingsButton).toHaveAttribute('aria-pressed', 'false')
    expect(settingsButton).toHaveAttribute('data-running', 'false')
  })

  it('закрывает меню Пуск при нажатии на приложение в доке', async () => {
    const user = userEvent.setup()
    renderSystemShell()

    await user.click(screen.getByRole('button', { name: 'Пуск' }))
    await user.click(screen.getByRole('menuitem', { name: /О системе/ }))
    await user.click(screen.getByRole('button', { name: 'Пуск' }))
    expect(
      screen.getByRole('menu', { name: 'Главное меню' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'О системе' }))

    expect(
      screen.queryByRole('menu', { name: 'Главное меню' }),
    ).not.toBeInTheDocument()
  })

  it('локализует ошибку приложения внутри его окна и сообщает о ней ядру', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)

    const reportPluginError = vi.fn()

    const user = userEvent.setup()

    try {
      render(
        <SystemShell
          apps={[
            ...apps,
            {
              id: 'broken',
              sourcePluginId: 'broken',
              title: 'Сломанное приложение',
              description: 'Падает только внутри окна',
              icon: TestIcon,
              component: BrokenApp,
            },
          ]}
          reportPluginError={reportPluginError}
        />,
      )

      await user.click(screen.getByRole('button', { name: 'Пуск' }))
      await user.click(
        screen.getByRole('menuitem', { name: /Сломанное приложение/ }),
      )

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Приложение «Сломанное приложение» недоступно.',
      )
      expect(reportPluginError).toHaveBeenCalledWith(
        'broken',
        expect.any(Error),
      )
      expect(
        screen.getByRole('banner', { name: 'Системная панель' }),
      ).toBeInTheDocument()
    } finally {
      consoleError.mockRestore()
    }
  })

  it('передаёт приложениям openAgentWindow для открытия конкретного агента', async () => {
    const user = userEvent.setup()
    renderSystemShell([
      ...apps,
      {
        id: 'agents',
        sourcePluginId: 'agents',
        title: 'Агенты',
        description: 'Управление агентами',
        icon: TestIcon,
        component: AgentOpenerApp,
      },
      {
        id: 'main-agent',
        sourcePluginId: 'agents',
        title: 'ИИ-Агент',
        description: 'Диалог с агентом',
        icon: TestIcon,
        component: AgentTestApp,
      },
    ])

    await user.click(screen.getByRole('button', { name: 'Агенты' }))
    await user.click(screen.getByRole('button', { name: 'Открыть второго' }))

    expect(
      screen.getByRole('dialog', { name: 'Второй агент' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Агент: agent-2')).toBeInTheDocument()
  })

  it('открывает отдельное окно на каждый запрос нового диалога', () => {
    renderSystemShell([
      ...apps,
      {
        id: 'main-agent',
        sourcePluginId: 'agents',
        title: 'ИИ-Агент',
        description: 'Диалог с агентом',
        icon: TestIcon,
        component: AgentTestApp,
      },
    ])

    act(() => {
      openSystemApp('main-agent', { agentId: 'agent-2', newDialogId: 'new-1' })
      openSystemApp('main-agent', { agentId: 'agent-2', newDialogId: 'new-2' })
      openSystemApp('main-agent', { agentId: 'agent-2', newDialogId: 'new-3' })
    })

    expect(screen.getAllByRole('dialog', { name: 'ИИ-Агент' })).toHaveLength(3)
  })

  it('переиспользует окна агента, открытого диалога и повторного запроса нового диалога', () => {
    renderSystemShell([
      ...apps,
      {
        id: 'main-agent',
        sourcePluginId: 'agents',
        title: 'ИИ-Агент',
        description: 'Диалог с агентом',
        icon: TestIcon,
        component: AgentTestApp,
      },
    ])

    act(() => {
      openSystemApp('main-agent', { agentId: 'agent-2' })
      openSystemApp('main-agent', {
        agentId: 'agent-2',
        sessionId: 'dialog-1',
      })
      openSystemApp('main-agent', {
        agentId: 'agent-2',
        sessionId: 'dialog-1',
      })
      openSystemApp('main-agent', {
        agentId: 'agent-2',
        newDialogId: 'new-1',
      })
      openSystemApp('main-agent', {
        agentId: 'agent-2',
        newDialogId: 'new-1',
      })
      openSystemApp('main-agent', { agentId: 'agent-2' })
    })

    expect(screen.getAllByRole('dialog', { name: 'ИИ-Агент' })).toHaveLength(3)
  })

  it('открывает окно агента по событию openSystemApp с параметрами', () => {
    renderSystemShell([
      ...apps,
      {
        id: 'main-agent',
        sourcePluginId: 'agents',
        title: 'ИИ-Агент',
        description: 'Диалог с агентом',
        icon: TestIcon,
        component: AgentTestApp,
      },
    ])

    act(() => {
      openSystemApp('main-agent', { agentId: 'agent-2' })
    })

    expect(screen.getByRole('dialog', { name: 'ИИ-Агент' })).toBeInTheDocument()
    expect(screen.getByText('Агент: agent-2')).toBeInTheDocument()
  })

  it('переключает окна приложения по нажатию на иконку дока', async () => {
    const user = userEvent.setup()
    renderSystemShell([
      ...apps,
      {
        id: 'main-agent',
        sourcePluginId: 'agents',
        title: 'ИИ-Агент',
        description: 'Диалог с агентом',
        icon: TestIcon,
        component: AgentTestApp,
      },
    ])

    act(() => {
      openSystemApp('main-agent', { agentId: 'agent-1' })
      openSystemApp('main-agent', { agentId: 'agent-2' })
    })

    const firstDialog = screen
      .getByText('Агент: agent-1')
      .closest('[role="dialog"]')

    const secondDialog = screen
      .getByText('Агент: agent-2')
      .closest('[role="dialog"]')

    expect(secondDialog).toHaveAttribute('data-active', 'true')
    expect(firstDialog).toHaveAttribute('data-active', 'false')

    await user.click(screen.getByRole('button', { name: 'ИИ-Агент' }))

    expect(firstDialog).toHaveAttribute('data-active', 'true')
    expect(secondDialog).toHaveAttribute('data-active', 'false')
  })

  it('открывает окно таск-менеджера по клику на его счётчики в верхней панели', async () => {
    const user = userEvent.setup()

    renderSystemShell([
      ...apps,
      {
        id: 'task-manager',
        sourcePluginId: 'agents',
        title: 'Таск-менеджер',
        description: 'Активные задачи',
        icon: TestIcon,
        component: TestApp,
      },
    ])

    await user.click(
      screen.getByRole('button', { name: /Выполняется задач: 0/ }),
    )

    expect(
      screen.getByRole('dialog', { name: 'Таск-менеджер' }),
    ).toBeInTheDocument()
  })
})
