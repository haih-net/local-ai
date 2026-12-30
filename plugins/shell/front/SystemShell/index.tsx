import { LayoutGrid } from 'lucide-react'
import type React from 'react'
import { useCallback, useEffect, useId, useMemo } from 'react'

import {
  Dock,
  DockButton,
  StartMenu,
  TopPanel,
  TopPanelButton,
  Window,
} from '@local-ai/ui-kit'
import type {
  StartMenuEntry,
  WindowPosition,
  WindowSize,
} from '@local-ai/ui-kit'
import { PluginErrorBoundary } from '@local-ai/core-front'
import type {
  OpenSystemAppEventDetail,
  SystemShellProps,
} from '@local-ai/plugin-contracts/front'
import { OPEN_SYSTEM_APP_EVENT } from '@local-ai/plugin-contracts/front'

import { TaskManagerStatus } from '../../../agents/front'
import { SystemClock } from '../SystemClock'
import { useStartMenuState } from './hooks/useStartMenuState'
import { useWindowManager } from './hooks/useWindowManager'
import type { SystemAppId } from './interfaces'
import {
  SystemShellBodyStyled,
  SystemShellDesktopStageStyled,
  SystemShellStyled,
} from './index.styles'

/** Упорядочивает системные приложения, сохраняя порядок регистрации при равных значениях. */
const orderSystemApps = (
  apps: SystemShellProps['apps'],
): SystemShellProps['apps'] =>
  [...apps].sort((left, right) => (left.order ?? 0) - (right.order ?? 0))

/** Создаёт обработчик ошибки приложения с указанием плагина-владельца. */
const createPluginErrorReporter =
  (
    pluginId: string,
    reportPluginError: SystemShellProps['reportPluginError'],
  ): ((error: Error) => void) =>
  (error) =>
    reportPluginError(pluginId, error)

/** Отображает рабочее пространство с верхней панелью, доком, окнами и меню «Пуск». */
export const SystemShell: React.FC<SystemShellProps> = ({
  apps,
  reportPluginError,
}) => {
  const systemApps = useMemo(() => orderSystemApps(apps), [apps])
  const {
    close: closeStartMenu,
    isOpen: isStartMenuOpen,
    toggle: toggleStartMenu,
  } = useStartMenuState()

  const {
    activateWindow,
    closeWindow,
    minimizeWindow,
    moveWindow,
    openApp,
    resizeWindow,
    toggleMaximized,
    windows,
  } = useWindowManager()

  const startButtonId = useId()
  const startMenuId = useId()

  useEffect(() => {
    /** Открывает приложение или окно агента по событию из другого окна. */
    const handleOpenSystemApp = (event: Event): void => {
      const detail = (event as CustomEvent<OpenSystemAppEventDetail>).detail
      if (detail === undefined || detail.appId.length === 0) {
        return
      }
      if (detail.params === undefined) {
        openApp(detail.appId)
        return
      }
      openApp(detail.appId, { params: detail.params })
    }

    window.addEventListener(OPEN_SYSTEM_APP_EVENT, handleOpenSystemApp)

    return () => {
      window.removeEventListener(OPEN_SYSTEM_APP_EVENT, handleOpenSystemApp)
    }
  }, [openApp])

  /** Открывает окно конкретного агента с его идентификатором. */
  const handleOpenAgentWindow = useCallback(
    (agentId: string, title: string): void => {
      openApp('main-agent', { params: { agentId }, title })
    },
    [openApp],
  )

  /** Закрывает меню и открывает выбранное системное приложение. */
  const handleStartMenuSelect = useCallback(
    (entryId: string): void => {
      const app = systemApps.find((candidate) => candidate.id === entryId)

      if (app) {
        closeStartMenu()
        openApp(app.id)
      }
    },
    [closeStartMenu, openApp, systemApps],
  )

  /** Открывает окно «Таск-менеджер» по клику на счётчики верхней панели. */
  const handleOpenTaskManager = useCallback((): void => {
    closeStartMenu()
    openApp('task-manager')
  }, [closeStartMenu, openApp])

  /** Открывает приложение из дока или переключает его открытые окна. */
  const handleDockApp = useCallback(
    (appId: SystemAppId): void => {
      closeStartMenu()

      const appWindows = windows
        .filter((windowState) => windowState.appId === appId)
        .sort((left, right) => right.zIndex - left.zIndex)

      if (appWindows.length === 0) {
        openApp(appId)
        return
      }

      if (appWindows.length === 1) {
        const onlyWindow = appWindows[0]

        if (onlyWindow === undefined) {
          return
        }

        if (onlyWindow.active && !onlyWindow.minimized) {
          minimizeWindow(onlyWindow.windowId)
        } else {
          activateWindow(onlyWindow.windowId)
        }
        return
      }

      const activeIndex = appWindows.findIndex(
        (windowState) => windowState.active && !windowState.minimized,
      )

      const nextWindow = appWindows[(activeIndex + 1) % appWindows.length]

      if (nextWindow !== undefined) {
        activateWindow(nextWindow.windowId)
      }
    },
    [activateWindow, closeStartMenu, minimizeWindow, openApp, windows],
  )

  const startMenuEntries: StartMenuEntry[] = useMemo(
    () =>
      systemApps.map((app) => ({
        id: app.id,
        label: app.title,
        description: app.description,
        icon: <app.icon aria-hidden="true" />,
      })),
    [systemApps],
  )

  const dockItems = useMemo(
    () =>
      systemApps.map((app) => {
        const appWindows = windows.filter(
          (windowState) => windowState.appId === app.id,
        )

        return {
          app,
          active: appWindows.some(
            (windowState) => windowState.active && !windowState.minimized,
          ),
          running: appWindows.length > 0,
          handlePress: (): void => handleDockApp(app.id),
        }
      }),
    [handleDockApp, systemApps, windows],
  )

  const windowItems = useMemo(
    () =>
      windows.flatMap((windowState) => {
        const app = systemApps.find(
          (candidate) => candidate.id === windowState.appId,
        )

        if (app === undefined) {
          return []
        }

        return [
          {
            app,
            title: windowState.title ?? app.title,
            handleActivate: (): void => activateWindow(windowState.windowId),
            handleClose: (): void => closeWindow(windowState.windowId),
            handleMaximize: (): void => toggleMaximized(windowState.windowId),
            handleMinimize: (): void => minimizeWindow(windowState.windowId),
            handleMove: (position: WindowPosition): void =>
              moveWindow(windowState.windowId, position),
            handleResize: (size: WindowSize): void =>
              resizeWindow(windowState.windowId, size),
            windowState,
          },
        ]
      }),
    [
      activateWindow,
      closeWindow,
      minimizeWindow,
      moveWindow,
      resizeWindow,
      toggleMaximized,
      windows,
      systemApps,
    ],
  )

  return (
    <SystemShellStyled aria-label="Local AI">
      <TopPanel
        start={
          <TopPanelButton
            active={isStartMenuOpen}
            aria-controls={startMenuId}
            aria-expanded={isStartMenuOpen}
            aria-haspopup="menu"
            buttonId={startButtonId}
            icon={<LayoutGrid aria-hidden="true" />}
            label="Пуск"
            onPress={toggleStartMenu}
          />
        }
        trailing={
          <>
            <TaskManagerStatus onOpen={handleOpenTaskManager} />
            <SystemClock />
          </>
        }
      />

      <SystemShellBodyStyled>
        <Dock label="Приложения">
          {dockItems.map(({ active, app, handlePress, running }) => (
            <DockButton
              active={active}
              icon={<app.icon aria-hidden="true" />}
              key={app.id}
              label={app.title}
              onPress={handlePress}
              running={running}
            />
          ))}
        </Dock>

        <SystemShellDesktopStageStyled>
          {windowItems.map(
            ({
              app,
              title,
              handleActivate,
              handleClose,
              handleMaximize,
              handleMinimize,
              handleMove,
              handleResize,
              windowState,
            }) => {
              const AppComponent = app.component

              return (
                <Window
                  active={windowState.active}
                  icon={<app.icon aria-hidden="true" />}
                  key={windowState.windowId}
                  maximized={windowState.maximized}
                  minimized={windowState.minimized}
                  onActivate={handleActivate}
                  onClose={handleClose}
                  onMaximize={handleMaximize}
                  onMinimize={handleMinimize}
                  onMove={handleMove}
                  onResize={handleResize}
                  position={windowState.position}
                  size={windowState.size}
                  title={title}
                  zIndex={windowState.zIndex}
                >
                  <PluginErrorBoundary
                    fallback={
                      <p role="alert">Приложение «{title}» недоступно.</p>
                    }
                    onError={createPluginErrorReporter(
                      app.sourcePluginId,
                      reportPluginError,
                    )}
                  >
                    <AppComponent
                      openAgentWindow={handleOpenAgentWindow}
                      params={windowState.params}
                    />
                  </PluginErrorBoundary>
                </Window>
              )
            },
          )}

          <StartMenu
            entries={startMenuEntries}
            isOpen={isStartMenuOpen}
            menuId={startMenuId}
            onClose={closeStartMenu}
            onSelect={handleStartMenuSelect}
            triggerId={startButtonId}
          />
        </SystemShellDesktopStageStyled>
      </SystemShellBodyStyled>
    </SystemShellStyled>
  )
}
