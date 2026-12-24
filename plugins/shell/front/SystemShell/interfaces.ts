import type { WindowPosition, WindowSize } from '@local-ai/ui-kit'
import type {
  FrontPluginIcon,
  RegisteredSystemApp,
} from '@local-ai/plugin-contracts/front'

import type {
  CreateDesktopShortcutInput,
  DesktopShortcut,
  DesktopShortcutAgentTarget,
  DesktopShortcutTargetKind,
  UpdateDesktopShortcutInput,
} from '../api/contracts'

/** Идентификатор доступного системного приложения. */
export type SystemAppId = string

/** Уникальный идентификатор открытого окна, например приложение или агент. */
export type SystemWindowId = string

/** Описание системного приложения для меню, ярлыков и окон вместе с плагином-владельцем. */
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
  selectTaskbarWindow: (windowState: SystemWindowState) => void
  toggleMaximized: (windowId: SystemWindowId) => void
  windows: ReadonlyArray<SystemWindowState>
}

/** Состояние и действия открытия главного меню. */
export interface StartMenuState {
  close: () => void
  isOpen: boolean
  toggle: () => void
}

/** Пункт рабочего стола: системное приложение по умолчанию или сохранённый ярлык. */
export interface DesktopShortcutItem {
  readonly id: string
  readonly title: string
  readonly icon: FrontPluginIcon
  readonly iconName: string
  readonly targetKind: DesktopShortcutTargetKind
  readonly targetId: string
  readonly shortcutId?: string
  readonly order: number
}

/** Положение открытого контекстного меню ярлыка. */
export interface ShortcutMenuState {
  readonly item: DesktopShortcutItem
  readonly x: number
  readonly y: number
}

/** Состояние диалога создания или изменения ярлыка. */
export interface ShortcutDialogState {
  readonly mode: 'create' | 'edit'
  readonly shortcut?: {
    readonly id: string
    readonly title: string
    readonly icon: string
    readonly targetKind: DesktopShortcutTargetKind
    readonly targetId: string
  }
}

/** Состояние и операции сохранённых ярлыков рабочего стола. */
export interface DesktopShortcutsController {
  readonly shortcuts: readonly DesktopShortcut[]
  readonly agents: readonly DesktopShortcutAgentTarget[]
  readonly reload: () => void
  readonly create: (input: CreateDesktopShortcutInput) => Promise<void>
  readonly update: (
    id: string,
    input: UpdateDesktopShortcutInput,
  ) => Promise<void>
  readonly remove: (id: string) => Promise<void>
}
