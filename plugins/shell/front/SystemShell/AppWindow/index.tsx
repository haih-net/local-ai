import type React from 'react'
import { memo, useCallback, useMemo } from 'react'

import { Window } from '@local-ai/ui-kit'
import type { WindowPosition, WindowSize } from '@local-ai/ui-kit'
import { PluginErrorBoundary } from '@local-ai/core-front'

import type { SystemShellAppWindowProps } from './interfaces'

/**
 * Показывает одно окно оболочки с содержимым приложения.
 * Содержимое мемоизируется отдельно от геометрии окна: перемещение и изменение
 * размера не перерисовывают приложение, а изменение состояния одного окна не
 * задевает соседние окна.
 */
const SystemShellAppWindowView: React.FC<SystemShellAppWindowProps> = ({
  app,
  openAgentWindow,
  reportPluginError,
  windowState,
  onActivate,
  onClose,
  onMaximize,
  onMinimize,
  onMove,
  onResize,
}) => {
  const { params, windowId } = windowState
  const AppComponent = app.component
  const title = windowState.title ?? app.title

  /** Активирует окно при нажатии на любую его часть. */
  const handleActivate = useCallback((): void => {
    onActivate(windowId)
  }, [onActivate, windowId])

  /** Закрывает окно по кнопке заголовка. */
  const handleClose = useCallback((): void => {
    onClose(windowId)
  }, [onClose, windowId])

  /** Переключает развёрнутое состояние окна. */
  const handleMaximize = useCallback((): void => {
    onMaximize(windowId)
  }, [onMaximize, windowId])

  /** Сворачивает окно по кнопке заголовка. */
  const handleMinimize = useCallback((): void => {
    onMinimize(windowId)
  }, [onMinimize, windowId])

  /** Передаёт оболочке новую позицию окна после перетаскивания. */
  const handleMove = useCallback(
    (position: WindowPosition): void => {
      onMove(windowId, position)
    },
    [onMove, windowId],
  )

  /** Передаёт оболочке новый размер окна после изменения размера. */
  const handleResize = useCallback(
    (size: WindowSize): void => {
      onResize(windowId, size)
    },
    [onResize, windowId],
  )

  /** Сообщает оболочке об ошибке приложения с указанием плагина-владельца. */
  const handleError = useCallback(
    (error: Error): void => {
      reportPluginError(app.sourcePluginId, error)
    },
    [app.sourcePluginId, reportPluginError],
  )

  const content = useMemo(
    () => (
      <PluginErrorBoundary
        fallback={<p role="alert">Приложение «{title}» недоступно.</p>}
        onError={handleError}
      >
        <AppComponent
          openAgentWindow={openAgentWindow}
          {...(params === undefined ? {} : { params })}
        />
      </PluginErrorBoundary>
    ),
    [AppComponent, handleError, openAgentWindow, params, title],
  )

  return (
    <Window
      active={windowState.active}
      icon={<app.icon aria-hidden="true" />}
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
      {content}
    </Window>
  )
}

/** Окно оболочки, которое перерисовывается только при изменении своего состояния. */
export const SystemShellAppWindow = memo(SystemShellAppWindowView)

SystemShellAppWindow.displayName = 'SystemShellAppWindow'
