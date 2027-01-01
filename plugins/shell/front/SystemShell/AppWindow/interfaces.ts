import type { WindowPosition, WindowSize } from '@local-ai/ui-kit'

import type { SystemAppDefinition, SystemWindowState } from '../interfaces'

/** Свойства окна системного приложения в оболочке. */
export interface SystemShellAppWindowProps {
  app: SystemAppDefinition
  openAgentWindow: (agentId: string, title: string) => void
  reportPluginError: (pluginId: string, error: Error) => void
  windowState: SystemWindowState
  onActivate: (windowId: string) => void
  onClose: (windowId: string) => void
  onMaximize: (windowId: string) => void
  onMinimize: (windowId: string) => void
  onMove: (windowId: string, position: WindowPosition) => void
  onResize: (windowId: string, size: WindowSize) => void
}
