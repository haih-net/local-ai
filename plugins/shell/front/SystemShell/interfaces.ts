import type { WindowPosition, WindowSize } from '@local-ai/ui-kit'
import type { RegisteredSystemApp } from '@local-ai/plugin-contracts/front'

/** Идентификатор доступного системного приложения. */
export type SystemAppId = string

/** Уникальный идентификатор открытого окна, например приложение или агент. */
export type SystemWindowId = string

/** Описание системного приложения для дока, меню и окон вместе с плагином-владельцем. */
export type SystemAppDefinition = RegisteredSystemApp

/** Параметры открытия окна приложения. */
export interface OpenWindowOptions {
  readonly params?: Readonly<Record<string, string>>
  readonly title?: string
}

/** Состояние окна запущенного системного приложения или агента. */
export interface SystemWindowState {
  active: boolean
  appId: SystemAppId
  windowId: SystemWindowId
  title?: string
  params?: Readonly<Record<string, string>>
  maximized: boolean
  minimized: boolean
  position: WindowPosition
  size: WindowSize
  zIndex: number
}

/** Операции управления окнами системных приложений. */
export interface WindowManager {
  activateWindow: (windowId: SystemWindowId) => void
  closeWindow: (windowId: SystemWindowId) => void
  minimizeWindow: (windowId: SystemWindowId) => void
  moveWindow: (windowId: SystemWindowId, position: WindowPosition) => void
  openApp: (appId: SystemAppId, options?: OpenWindowOptions) => void
  resizeWindow: (windowId: SystemWindowId, size: WindowSize) => void
  toggleMaximized: (windowId: SystemWindowId) => void
  windows: ReadonlyArray<SystemWindowState>
}

/** Состояние и действия открытия главного меню. */
export interface StartMenuState {
  close: () => void
  isOpen: boolean
  toggle: () => void
}
