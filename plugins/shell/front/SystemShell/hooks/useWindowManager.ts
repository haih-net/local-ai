import { useCallback, useRef, useState } from 'react'

import type { WindowPosition, WindowSize } from '@local-ai/ui-kit'

import type {
  OpenWindowOptions,
  SystemAppId,
  SystemWindowId,
  SystemWindowState,
  WindowManager,
} from '../interfaces'

/** Размер окна, который система назначает новому приложению по умолчанию. */
const DEFAULT_WINDOW_SIZE: WindowSize = { width: 736, height: 512 }

/** Возвращает ключ диалога агента, открытого в окне или запрошенного заново. */
const createDialogWindowKey = (
  params: Readonly<Record<string, string>> | undefined,
): string | undefined => {
  const sessionId = params?.sessionId?.trim()

  if (sessionId !== undefined && sessionId.length > 0) {
    return `dialog:${sessionId}`
  }

  const newDialogId = params?.newDialogId?.trim()

  if (newDialogId !== undefined && newDialogId.length > 0) {
    return `new-dialog:${newDialogId}`
  }

  return undefined
}

/** Собирает уникальный идентификатор окна с учётом агента и его диалога. */
const createWindowId = (
  appId: SystemAppId,
  options: OpenWindowOptions | undefined,
): SystemWindowId => {
  const agentId = options?.params?.agentId

  if (agentId === undefined) {
    return appId
  }

  const dialogKey = createDialogWindowKey(options?.params)

  return dialogKey === undefined
    ? `${appId}:${agentId}`
    : `${appId}:${agentId}:${dialogKey}`
}

/** Управляет открытыми окнами, их порядком и состоянием на панели задач. */
export const useWindowManager = (): WindowManager => {
  const [windows, setWindows] = useState<ReadonlyArray<SystemWindowState>>([])
  const nextZIndex = useRef(1)

  /** Делает окно активным и поднимает его на передний план. */
  const activateWindow = useCallback(
    (windowId: SystemWindowId): void => {
      const target = windows.find(
        (windowState) => windowState.windowId === windowId,
      )

      if (!target || (target.active && !target.minimized)) {
        return
      }

      const zIndex = nextZIndex.current
      nextZIndex.current += 1
      setWindows((current) =>
        current.map((windowState) =>
          windowState.windowId === windowId
            ? { ...windowState, active: true, minimized: false, zIndex }
            : { ...windowState, active: false },
        ),
      )
    },
    [windows],
  )

  /** Сворачивает окно и передаёт активность следующему видимому окну. */
  const minimizeWindow = useCallback((windowId: SystemWindowId): void => {
    setWindows((current) => {
      const minimizedWindows = current.map((windowState) =>
        windowState.windowId === windowId
          ? { ...windowState, active: false, minimized: true }
          : windowState,
      )

      const nextActive = [...minimizedWindows]
        .filter((windowState) => !windowState.minimized)
        .sort((left, right) => right.zIndex - left.zIndex)[0]

      return minimizedWindows.map((windowState) => ({
        ...windowState,
        active: windowState.windowId === nextActive?.windowId,
      }))
    })
  }, [])

  /** Закрывает окно и выбирает новое активное окно. */
  const closeWindow = useCallback((windowId: SystemWindowId): void => {
    setWindows((current) => {
      const remaining = current.filter(
        (windowState) => windowState.windowId !== windowId,
      )

      const nextActive = [...remaining]
        .filter((windowState) => !windowState.minimized)
        .sort((left, right) => right.zIndex - left.zIndex)[0]

      return remaining.map((windowState) => ({
        ...windowState,
        active: windowState.windowId === nextActive?.windowId,
      }))
    })
  }, [])

  /** Переключает развёрнутое состояние окна. */
  const toggleMaximized = useCallback((windowId: SystemWindowId): void => {
    setWindows((current) =>
      current.map((windowState) =>
        windowState.windowId === windowId
          ? { ...windowState, maximized: !windowState.maximized }
          : windowState,
      ),
    )
  }, [])

  /** Перемещает окно в новую позицию. */
  const moveWindow = useCallback(
    (windowId: SystemWindowId, position: WindowPosition): void => {
      setWindows((current) =>
        current.map((windowState) =>
          windowState.windowId === windowId
            ? { ...windowState, position }
            : windowState,
        ),
      )
    },
    [],
  )

  /** Изменяет размеры окна. */
  const resizeWindow = useCallback(
    (windowId: SystemWindowId, size: WindowSize): void => {
      setWindows((current) =>
        current.map((windowState) =>
          windowState.windowId === windowId
            ? { ...windowState, size }
            : windowState,
        ),
      )
    },
    [],
  )

  /** Открывает приложение или восстанавливает уже открытое окно с теми же параметрами. */
  const openApp = useCallback(
    (appId: SystemAppId, options?: OpenWindowOptions): void => {
      const windowId = createWindowId(appId, options)
      const zIndex = nextZIndex.current
      nextZIndex.current += 1

      setWindows((current) => {
        const existing = current.find(
          (windowState) => windowState.windowId === windowId,
        )

        if (existing !== undefined) {
          return current.map((windowState) =>
            windowState.windowId === windowId
              ? {
                  ...windowState,
                  active: true,
                  minimized: false,
                  zIndex,
                  ...(options?.title === undefined
                    ? {}
                    : { title: options.title }),
                  ...(options?.params === undefined
                    ? {}
                    : { params: options.params }),
                }
              : { ...windowState, active: false },
          )
        }

        return [
          ...current.map((windowState) => ({ ...windowState, active: false })),
          {
            appId,
            windowId,
            active: true,
            maximized: false,
            minimized: false,
            position: {
              x: 164 + current.length * 36,
              y: 72 + current.length * 28,
            },
            size: DEFAULT_WINDOW_SIZE,
            zIndex,
            ...(options?.title === undefined ? {} : { title: options.title }),
            ...(options?.params === undefined
              ? {}
              : { params: options.params }),
          },
        ]
      })
    },
    [],
  )

  /** Сворачивает активное окно или активирует выбранное с панели задач. */
  const selectTaskbarWindow = useCallback(
    (windowState: SystemWindowState): void => {
      if (windowState.active && !windowState.minimized) {
        minimizeWindow(windowState.windowId)
        return
      }

      activateWindow(windowState.windowId)
    },
    [activateWindow, minimizeWindow],
  )

  return {
    activateWindow,
    closeWindow,
    minimizeWindow,
    moveWindow,
    openApp,
    resizeWindow,
    selectTaskbarWindow,
    toggleMaximized,
    windows,
  }
}
