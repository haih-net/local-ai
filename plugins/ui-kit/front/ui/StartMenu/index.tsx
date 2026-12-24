import type React from 'react'

import { useStartMenu } from './hooks/useStartMenu'
import { StartMenuItem } from './Item'
import {
  StartMenuHeaderStyled,
  StartMenuHintStyled,
  StartMenuItemsStyled,
  StartMenuPanelStyled,
  StartMenuStyled,
  StartMenuSystemNameStyled,
} from './index.styles'
import type { StartMenuProps } from './interfaces'

/** Отображает главное меню системы со списком доступных приложений. */
export const StartMenu: React.FC<StartMenuProps> = ({
  entries,
  isOpen,
  menuId,
  onClose,
  onSelect,
  systemName = 'Local AI',
  triggerId,
}) => {
  const { items, menuProps, menuRef, state } = useStartMenu({
    entries,
    isOpen,
    menuId,
    onClose,
    onSelect,
    triggerId,
  })

  if (!isOpen) {
    return null
  }

  return (
    <StartMenuStyled>
      <StartMenuPanelStyled {...menuProps} ref={menuRef}>
        <StartMenuHeaderStyled>
          <StartMenuSystemNameStyled>{systemName}</StartMenuSystemNameStyled>
          <StartMenuHintStyled>Приложения системы</StartMenuHintStyled>
        </StartMenuHeaderStyled>
        <StartMenuItemsStyled>
          {items.map((item) => (
            <StartMenuItem key={item.key} item={item} state={state} />
          ))}
        </StartMenuItemsStyled>
      </StartMenuPanelStyled>
    </StartMenuStyled>
  )
}
