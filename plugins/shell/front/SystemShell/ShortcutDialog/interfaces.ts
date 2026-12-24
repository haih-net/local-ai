import type { CreateDesktopShortcutInput } from '../../api/contracts'
import type { DesktopShortcutAgentTarget } from '../../api/contracts'
import type { ShortcutDialogState, SystemAppDefinition } from '../interfaces'

/** Свойства диалога создания и изменения ярлыка рабочего стола. */
export interface SystemShellShortcutDialogProps {
  readonly state: ShortcutDialogState
  readonly apps: readonly SystemAppDefinition[]
  readonly agents: readonly DesktopShortcutAgentTarget[]
  readonly isSaving: boolean
  readonly error?: string
  readonly onSubmit: (input: CreateDesktopShortcutInput) => void
  readonly onCancel: () => void
}
