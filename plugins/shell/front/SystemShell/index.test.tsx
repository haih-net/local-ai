import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type React from 'react'
import { useCallback } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { openSystemApp } from '@local-ai/plugin-contracts/front'
import type { SystemAppComponentProps } from '@local-ai/plugin-contracts/front'

import {
  createDesktopShortcut,
  deleteDesktopShortcut,
  fetchDesktopShortcutAgentTargets,
  fetchDesktopShortcuts,
  updateDesktopShortcut,
} from '../api/desktopShortcuts'
import type { DesktopShortcut } from '../api/contracts'
import type { SystemAppDefinition } from './interfaces'
import { SystemShell } from '.'

vi.mock('../api/desktopShortcuts', () => ({
  fetchDesktopShortcuts: vi.fn(),
  fetchDesktopShortcutAgentTargets: vi.fn(),
  createDesktopShortcut: vi.fn(),
  updateDesktopShortcut: vi.fn(),
  deleteDesktopShortcut: vi.fn(),
}))

const mockedFetchShortcuts = vi.mocked(fetchDesktopShortcuts)
const mockedFetchAgentTargets = vi.mocked(fetchDesktopShortcutAgentTargets)
const mockedCreateShortcut = vi.mocked(createDesktopShortcut)
const mockedUpdateShortcut = vi.mocked(updateDesktopShortcut)
const mockedDeleteShortcut = vi.mocked(deleteDesktopShortcut)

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

const shortcutOnAgent: DesktopShortcut = {
  id: 'shortcut-1',
  title: 'Мой агент',
  icon: 'bot',
  targetKind: 'agent',
  targetId: 'agent-1',
  order: 0,
  createdAt: '2026-12-26T10:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
}

describe('SystemShell', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockedFetchShortcuts.mockResolvedValue([])
    mockedFetchAgentTargets.mockResolvedValue([
      { id: 'agent-1', name: 'Первый агент' },
      { id: 'agent-2', name: 'Второй агент' },
    ])
    mockedCreateShortcut.mockResolvedValue(shortcutOnAgent)
    mockedUpdateShortcut.mockResolvedValue(shortcutOnAgent)
    mockedDeleteShortcut.mockResolvedValue(undefined)
  })

  it('запускается с пустой панелью задач и показывает системные приложения на рабочем столе', async () => {
    renderSystemShell()

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const taskbar = screen.getByRole('navigation', { name: 'Панель задач' })
    expect(
      within(taskbar).queryByRole('button', { name: 'О системе' }),
    ).not.toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: 'Настройки' }),
    ).toBeInTheDocument()
  })

  it('ставит пункты меню из модулей в начале, а «О системе» — внизу', async () => {
    const user = userEvent.setup()
    renderSystemShell()

    const desktopShortcuts = within(
      screen.getByLabelText('Ярлыки рабочего стола'),
    ).getAllByRole('button')

    expect(desktopShortcuts.map((button) => button.title)).toEqual([
      'Открыть: Настройки',
      'Открыть: О системе',
      'Создать ярлык',
    ])

    await user.click(screen.getByRole('button', { name: 'Пуск' }))
    const menuItems = screen.getAllByRole('menuitem')
    expect(menuItems[0]).toHaveTextContent('Настройки')
    expect(menuItems.at(-1)).toHaveTextContent('О системе')
  })

  it('запускает приложение из меню Пуск и следит за ним на панели задач', async () => {
    const user = userEvent.setup()
    renderSystemShell()

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Пуск' }))
    await user.click(screen.getByRole('menuitem', { name: /Настройки/ }))

    expect(
      screen.getByRole('dialog', { name: 'Настройки' }),
    ).toBeInTheDocument()

    const taskbar = screen.getByRole('navigation', { name: 'Панель задач' })
    const settingsButton = within(taskbar).getByRole('button', {
      name: 'Настройки',
    })

    expect(settingsButton).toHaveAttribute('aria-pressed', 'true')

    await user.click(settingsButton)
    expect(
      screen.queryByRole('dialog', { name: 'Настройки' }),
    ).not.toBeInTheDocument()

    await user.click(settingsButton)
    expect(
      screen.getByRole('dialog', { name: 'Настройки' }),
    ).toBeInTheDocument()
  })

  it('закрывает приложение и убирает его с панели задач', async () => {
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
    const taskbar = screen.getByRole('navigation', { name: 'Панель задач' })
    expect(
      within(taskbar).queryByRole('button', { name: 'Настройки' }),
    ).not.toBeInTheDocument()
  })

  it('закрывает меню Пуск при выборе приложения на панели задач', async () => {
    const user = userEvent.setup()
    renderSystemShell()

    await user.click(screen.getByRole('button', { name: 'Пуск' }))
    await user.click(screen.getByRole('menuitem', { name: /О системе/ }))
    await user.click(screen.getByRole('button', { name: 'Пуск' }))
    expect(
      screen.getByRole('menu', { name: 'Главное меню' }),
    ).toBeInTheDocument()

    const taskbar = screen.getByRole('navigation', { name: 'Панель задач' })
    await user.click(within(taskbar).getByRole('button', { name: 'О системе' }))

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
        screen.getByRole('navigation', { name: 'Панель задач' }),
      ).toBeInTheDocument()
    } finally {
      consoleError.mockRestore()
    }
  })

  it('открывает окно агента по ярлыку рабочего стола с его agentId', async () => {
    mockedFetchShortcuts.mockResolvedValue([shortcutOnAgent])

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

    const shortcutButton = await screen.findByRole('button', {
      name: 'Мой агент',
    })

    await user.click(shortcutButton)

    expect(
      screen.getByRole('dialog', { name: 'Мой агент' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Агент: agent-1')).toBeInTheDocument()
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

    await user.click(await screen.findByRole('button', { name: 'Агенты' }))
    await user.click(screen.getByRole('button', { name: 'Открыть второго' }))

    expect(
      screen.getByRole('dialog', { name: 'Второй агент' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Агент: agent-2')).toBeInTheDocument()
  })

  it('открывает отдельное окно на каждый запрос нового диалога', async () => {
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

  it('переиспользует окна агента, открытого диалога и повторного запроса нового диалога', async () => {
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

  it('открывает окно агента по событию openSystemApp с параметрами', async () => {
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

  it('создаёт, изменяет и удаляет ярлык рабочего стола', async () => {
    mockedFetchShortcuts
      .mockResolvedValueOnce([])
      .mockResolvedValue([shortcutOnAgent])

    const user = userEvent.setup()
    renderSystemShell()

    await user.click(
      await screen.findByRole('button', { name: 'Создать ярлык' }),
    )

    const createDialog = screen.getByRole('dialog', { name: 'Новый ярлык' })
    fireEvent.change(within(createDialog).getByLabelText('Название'), {
      target: { value: 'Мой агент' },
    })
    await user.selectOptions(
      within(createDialog).getByLabelText('Иконка'),
      'bot',
    )
    await user.click(
      within(createDialog).getByRole('button', { name: 'Агент' }),
    )
    await user.selectOptions(
      within(createDialog).getByLabelText('Цель ярлыка'),
      'agent-1',
    )
    await user.click(
      within(createDialog).getByRole('button', { name: 'Создать ярлык' }),
    )

    await waitFor(() => {
      expect(mockedCreateShortcut).toHaveBeenCalledWith({
        title: 'Мой агент',
        icon: 'bot',
        targetKind: 'agent',
        targetId: 'agent-1',
      })
    })

    const shortcutButton = await screen.findByRole('button', {
      name: 'Мой агент',
    })

    fireEvent.contextMenu(shortcutButton)
    await user.click(screen.getByRole('menuitem', { name: 'Изменить' }))

    const editDialog = screen.getByRole('dialog', { name: 'Изменить ярлык' })
    fireEvent.change(within(editDialog).getByLabelText('Название'), {
      target: { value: 'Обновлённый ярлык' },
    })
    await user.click(
      within(editDialog).getByRole('button', { name: 'Сохранить' }),
    )

    await waitFor(() => {
      expect(mockedUpdateShortcut).toHaveBeenCalledWith('shortcut-1', {
        title: 'Обновлённый ярлык',
        icon: 'bot',
        targetKind: 'agent',
        targetId: 'agent-1',
      })
    })

    fireEvent.contextMenu(
      await screen.findByRole('button', { name: 'Мой агент' }),
    )
    await user.click(screen.getByRole('menuitem', { name: 'Удалить' }))

    await waitFor(() => {
      expect(mockedDeleteShortcut).toHaveBeenCalledWith('shortcut-1')
    })
  })
})
