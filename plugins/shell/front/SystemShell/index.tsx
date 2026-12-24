import { LayoutGrid, Plus } from 'lucide-react'
import type React from 'react'
import { useCallback, useEffect, useId, useMemo, useState } from 'react'

import { StartMenu, Taskbar, TaskbarButton, Window } from '@local-ai/ui-kit'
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

import type { CreateDesktopShortcutInput } from '../api/contracts'
import { SystemClock } from '../SystemClock'
import { SystemShellDesktopItem } from './DesktopItem'
import { useDesktopShortcuts } from './hooks/useDesktopShortcuts'
import { useStartMenuState } from './hooks/useStartMenuState'
import { useWindowManager } from './hooks/useWindowManager'
import type {
  DesktopShortcutItem,
  ShortcutDialogState,
  ShortcutMenuState,
} from './interfaces'
import { SystemShellShortcutDialog } from './ShortcutDialog'
import { SystemShellShortcutMenu } from './ShortcutMenu'
import { resolveShortcutIcon } from './shortcutIcons'
import {
  SystemShellAlertStyled,
  SystemShellDesktopAddStyled,
  SystemShellDesktopShortcutsStyled,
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

/** Отображает рабочее пространство с ярлыками, окнами, меню и панелью задач. */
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
    selectTaskbarWindow,
    toggleMaximized,
    windows,
  } = useWindowManager()

  const {
    shortcuts,
    agents: shortcutAgents,
    create: createShortcut,
    update: updateShortcut,
    remove: removeShortcut,
  } = useDesktopShortcuts()

  const [shortcutDialog, setShortcutDialog] = useState<ShortcutDialogState>()
  const [shortcutMenu, setShortcutMenu] = useState<ShortcutMenuState>()
  const [shortcutError, setShortcutError] = useState<string>()
  const [isShortcutSaving, setIsShortcutSaving] = useState(false)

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

  const desktopItems = useMemo<readonly DesktopShortcutItem[]>(() => {
    const customItems: DesktopShortcutItem[] = []
    const overriddenApps = new Set<string>()

    for (const shortcut of shortcuts) {
      if (shortcut.targetKind === 'app') {
        const app = systemApps.find(
          (candidate) => candidate.id === shortcut.targetId,
        )

        if (app === undefined) {
          continue
        }
        overriddenApps.add(app.id)
        customItems.push({
          id: `shortcut:${shortcut.id}`,
          title: shortcut.title,
          icon: resolveShortcutIcon(shortcut.icon),
          iconName: shortcut.icon,
          targetKind: 'app',
          targetId: shortcut.targetId,
          shortcutId: shortcut.id,
          order: shortcut.order,
        })
        continue
      }

      const agent = shortcutAgents.find(
        (candidate) => candidate.id === shortcut.targetId,
      )

      if (agent === undefined) {
        continue
      }
      customItems.push({
        id: `shortcut:${shortcut.id}`,
        title: shortcut.title,
        icon: resolveShortcutIcon(shortcut.icon),
        iconName: shortcut.icon,
        targetKind: 'agent',
        targetId: shortcut.targetId,
        shortcutId: shortcut.id,
        order: shortcut.order,
      })
    }

    const defaultItems: DesktopShortcutItem[] = systemApps
      .filter((app) => !overriddenApps.has(app.id))
      .map((app, position) => ({
        id: `app:${app.id}`,
        title: app.title,
        icon: app.icon,
        iconName: 'app-window',
        targetKind: 'app',
        targetId: app.id,
        order: 1000 + position,
      }))

    return [...customItems, ...defaultItems].sort(
      (left, right) => left.order - right.order,
    )
  }, [shortcutAgents, shortcuts, systemApps])

  /** Открывает цель ярлыка рабочего стола. */
  const handleOpenShortcutItem = useCallback(
    (item: DesktopShortcutItem): void => {
      if (item.targetKind === 'agent') {
        openApp('main-agent', {
          params: { agentId: item.targetId },
          title: item.title,
        })
        return
      }
      openApp(item.targetId)
    },
    [openApp],
  )

  /** Показывает контекстное меню ярлыка в точке курсора. */
  const handleOpenShortcutMenu = useCallback(
    (item: DesktopShortcutItem, x: number, y: number): void => {
      setShortcutMenu({ item, x, y })
    },
    [],
  )

  /** Закрывает контекстное меню ярлыка. */
  const handleCloseShortcutMenu = useCallback((): void => {
    setShortcutMenu(undefined)
  }, [])

  /** Открывает диалог создания нового ярлыка. */
  const handleCreateShortcut = useCallback((): void => {
    setShortcutError(undefined)
    setShortcutMenu(undefined)
    setShortcutDialog({ mode: 'create' })
  }, [])

  /** Открывает диалог изменения сохранённого ярлыка. */
  const handleEditShortcut = useCallback(
    (shortcutId: string): void => {
      const shortcut = shortcuts.find(
        (candidate) => candidate.id === shortcutId,
      )

      if (shortcut === undefined) {
        return
      }
      setShortcutError(undefined)
      setShortcutDialog({
        mode: 'edit',
        shortcut: {
          id: shortcut.id,
          title: shortcut.title,
          icon: shortcut.icon,
          targetKind: shortcut.targetKind,
          targetId: shortcut.targetId,
        },
      })
    },
    [shortcuts],
  )

  /** Удаляет сохранённый ярлык и сообщает об ошибке на рабочем столе. */
  const handleDeleteShortcut = useCallback(
    (shortcutId: string): void => {
      setShortcutError(undefined)
      void removeShortcut(shortcutId).catch((reason: unknown) => {
        setShortcutError(
          reason instanceof Error ? reason.message : 'Не удалось удалить ярлык',
        )
      })
    },
    [removeShortcut],
  )

  /** Сохраняет новый или изменённый ярлык. */
  const handleSubmitShortcut = useCallback(
    (input: CreateDesktopShortcutInput): void => {
      const dialog = shortcutDialog
      if (dialog === undefined) {
        return
      }

      setIsShortcutSaving(true)
      setShortcutError(undefined)

      const operation =
        dialog.mode === 'edit' && dialog.shortcut !== undefined
          ? updateShortcut(dialog.shortcut.id, input)
          : createShortcut(input)

      void operation
        .then(() => {
          setShortcutDialog(undefined)
        })
        .catch((reason: unknown) => {
          setShortcutError(
            reason instanceof Error
              ? reason.message
              : 'Не удалось сохранить ярлык',
          )
        })
        .finally(() => {
          setIsShortcutSaving(false)
        })
    },
    [createShortcut, shortcutDialog, updateShortcut],
  )

  /** Закрывает диалог ярлыка без сохранения. */
  const handleCancelShortcutDialog = useCallback((): void => {
    if (isShortcutSaving) {
      return
    }
    setShortcutDialog(undefined)
    setShortcutError(undefined)
  }, [isShortcutSaving])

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
            handleTaskbarPress: (): void => {
              closeStartMenu()
              selectTaskbarWindow(windowState)
            },
            windowState,
          },
        ]
      }),
    [
      activateWindow,
      closeStartMenu,
      closeWindow,
      minimizeWindow,
      moveWindow,
      resizeWindow,
      selectTaskbarWindow,
      toggleMaximized,
      windows,
      systemApps,
    ],
  )

  return (
    <SystemShellStyled aria-label="Local AI">
      <SystemShellDesktopStageStyled>
        <SystemShellDesktopShortcutsStyled aria-label="Ярлыки рабочего стола">
          {desktopItems.map((item) => (
            <SystemShellDesktopItem
              item={item}
              key={item.id}
              onOpen={handleOpenShortcutItem}
              onOpenMenu={handleOpenShortcutMenu}
            />
          ))}
          <SystemShellDesktopAddStyled
            aria-label="Создать ярлык"
            onClick={handleCreateShortcut}
            title="Создать ярлык"
            type="button"
          >
            <Plus aria-hidden="true" />
            <span>Ярлык</span>
          </SystemShellDesktopAddStyled>
        </SystemShellDesktopShortcutsStyled>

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

        {shortcutMenu === undefined ? null : (
          <SystemShellShortcutMenu
            onClose={handleCloseShortcutMenu}
            onDelete={handleDeleteShortcut}
            onEdit={handleEditShortcut}
            onOpen={handleOpenShortcutItem}
            state={shortcutMenu}
          />
        )}
      </SystemShellDesktopStageStyled>

      <Taskbar
        start={
          <TaskbarButton
            active={isStartMenuOpen}
            aria-controls={startMenuId}
            aria-expanded={isStartMenuOpen}
            aria-haspopup="menu"
            buttonId={startButtonId}
            emphasis="start"
            icon={<LayoutGrid aria-hidden="true" />}
            label="Пуск"
            onPress={toggleStartMenu}
          />
        }
        trailing={<SystemClock />}
      >
        {windowItems.map(({ app, title, handleTaskbarPress, windowState }) => {
          return (
            <TaskbarButton
              active={windowState.active}
              icon={<app.icon aria-hidden="true" />}
              key={windowState.windowId}
              label={title}
              minimized={windowState.minimized}
              onPress={handleTaskbarPress}
            />
          )
        })}
      </Taskbar>

      {shortcutDialog === undefined ? null : (
        <SystemShellShortcutDialog
          agents={shortcutAgents}
          apps={systemApps}
          error={shortcutError}
          isSaving={isShortcutSaving}
          onCancel={handleCancelShortcutDialog}
          onSubmit={handleSubmitShortcut}
          state={shortcutDialog}
        />
      )}
      {shortcutError !== undefined && shortcutDialog === undefined ? (
        <SystemShellAlertStyled role="alert">
          {shortcutError}
        </SystemShellAlertStyled>
      ) : null}
    </SystemShellStyled>
  )
}
