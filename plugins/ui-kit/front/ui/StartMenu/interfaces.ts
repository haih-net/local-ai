import type { ReactNode, RefObject } from 'react'
import type { mergeProps } from 'react-aria'
import type { TreeState } from 'react-stately'

/** Описание приложения, отображаемого пунктом меню «Пуск». */
export interface StartMenuEntry {
  description?: string
  icon: ReactNode
  id: string
  label: string
}

/** Свойства компонента главного меню. */
export interface StartMenuProps {
  entries: readonly StartMenuEntry[]
  isOpen: boolean
  menuId: string
  onClose: () => void
  onSelect: (entryId: string) => void
  systemName?: string
  triggerId: string
}

/** Модель пункта меню, подготовленная для отрисовки. */
export interface StartMenuItemModel {
  entry: StartMenuEntry
  key: string
}

/** Параметры локального хука меню «Пуск». */
export interface UseStartMenuOptions {
  entries: readonly StartMenuEntry[]
  isOpen: boolean
  menuId: string
  onClose: () => void
  onSelect: (entryId: string) => void
  triggerId: string
}

/** Состояние и ARIA-свойства открытого меню «Пуск». */
export interface StartMenuAria {
  items: StartMenuItemModel[]
  menuRef: RefObject<HTMLDivElement | null>
  menuProps: ReturnType<typeof mergeProps>
  state: TreeState<StartMenuEntry>
}
