import type { ReactElement } from 'react'
import { useRef } from 'react'
import { mergeProps, useMenu, useOverlay } from 'react-aria'
import { Item, useTreeState, type ItemProps } from 'react-stately'

import type {
  StartMenuAria,
  StartMenuEntry,
  StartMenuItemModel,
  UseStartMenuOptions,
} from '../interfaces'

/** Управляет состоянием, клавиатурой и закрытием меню «Пуск». */
export const useStartMenu = ({
  entries,
  isOpen,
  menuId,
  onClose,
  onSelect,
  triggerId,
}: UseStartMenuOptions): StartMenuAria => {
  const menuRef = useRef<HTMLDivElement>(null)
  const state = useTreeState<StartMenuEntry>({
    items: entries,
    children: (entry): ReactElement<ItemProps<StartMenuEntry>> => (
      <Item key={entry.id} textValue={entry.label}>
        {entry.label}
      </Item>
    ),
  })

  const { menuProps } = useMenu(
    {
      'aria-label': 'Главное меню',
      autoFocus: 'first',
      escapeKeyBehavior: 'none',
      id: menuId,
      onAction: (key): void => onSelect(String(key)),
    },
    state,
    menuRef,
  )

  const { overlayProps } = useOverlay(
    {
      isDismissable: true,
      isOpen,
      onClose,
      shouldCloseOnInteractOutside: (element): boolean => {
        const trigger = document.getElementById(triggerId)
        return !trigger?.contains(element)
      },
    },
    menuRef,
  )

  const items = [...state.collection].flatMap((node): StartMenuItemModel[] =>
    node.value ? [{ key: String(node.key), entry: node.value }] : [],
  )

  return {
    items,
    menuRef,
    menuProps: mergeProps(menuProps, overlayProps),
    state,
  }
}
