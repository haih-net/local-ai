import type React from 'react'
import { useRef } from 'react'
import { useMenuItem } from 'react-aria'

import {
  StartMenuItemDescriptionStyled,
  StartMenuItemIconStyled,
  StartMenuItemLabelStyled,
  StartMenuItemStyled,
  StartMenuItemTextStyled,
} from './index.styles'
import type { StartMenuItemProps } from './interfaces'

/** Отображает приложение как доступный пункт меню «Пуск». */
export const StartMenuItem: React.FC<StartMenuItemProps> = ({
  item,
  state,
}) => {
  const ref = useRef<HTMLLIElement>(null)
  const { menuItemProps, labelProps, descriptionProps, isFocused, isPressed } =
    useMenuItem({ key: item.key }, state, ref)

  return (
    <StartMenuItemStyled
      {...menuItemProps}
      data-focused={isFocused}
      data-pressed={isPressed}
      ref={ref}
      role="menuitem"
    >
      <StartMenuItemIconStyled aria-hidden="true">
        {item.entry.icon}
      </StartMenuItemIconStyled>
      <StartMenuItemTextStyled>
        <StartMenuItemLabelStyled {...labelProps}>
          {item.entry.label}
        </StartMenuItemLabelStyled>
        {item.entry.description ? (
          <StartMenuItemDescriptionStyled {...descriptionProps}>
            {item.entry.description}
          </StartMenuItemDescriptionStyled>
        ) : null}
      </StartMenuItemTextStyled>
    </StartMenuItemStyled>
  )
}
