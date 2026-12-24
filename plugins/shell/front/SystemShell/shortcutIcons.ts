import {
  AppWindow,
  Bot,
  Calendar,
  FileText,
  Folder,
  Globe,
  ListTodo,
  NotebookPen,
  Settings,
  Sparkles,
  Star,
  Terminal,
  Users,
} from 'lucide-react'

import type { FrontPluginIcon } from '@local-ai/plugin-contracts/front'

/** Вариант иконки ярлыка из набора lucide. */
export interface ShortcutIconOption {
  readonly id: string
  readonly label: string
  readonly icon: FrontPluginIcon
}

/** Иконка нового ярлыка по умолчанию. */
export const DEFAULT_SHORTCUT_ICON = 'app-window'

/** Набор иконок lucide, доступных сохранённым ярлыкам рабочего стола. */
export const SHORTCUT_ICON_OPTIONS: readonly ShortcutIconOption[] = [
  { id: 'app-window', label: 'Окно приложения', icon: AppWindow },
  { id: 'bot', label: 'ИИ-Агент', icon: Bot },
  { id: 'users', label: 'Агенты', icon: Users },
  { id: 'settings', label: 'Настройки', icon: Settings },
  { id: 'folder', label: 'Папка', icon: Folder },
  { id: 'file-text', label: 'Документ', icon: FileText },
  { id: 'terminal', label: 'Терминал', icon: Terminal },
  { id: 'globe', label: 'Интернет', icon: Globe },
  { id: 'calendar', label: 'Календарь', icon: Calendar },
  { id: 'notebook', label: 'Заметки', icon: NotebookPen },
  { id: 'list-todo', label: 'Задачи', icon: ListTodo },
  { id: 'sparkles', label: 'Возможности', icon: Sparkles },
  { id: 'star', label: 'Избранное', icon: Star },
]

const iconsById = new Map(
  SHORTCUT_ICON_OPTIONS.map((option) => [option.id, option.icon]),
)

/** Возвращает иконку lucide по имени сохранённого ярлыка с запасным значком. */
export function resolveShortcutIcon(iconId: string): FrontPluginIcon {
  return iconsById.get(iconId) ?? AppWindow
}
