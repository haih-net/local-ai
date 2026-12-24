import type React from 'react'
import { useRef } from 'react'
import { useButton } from 'react-aria'

import {
  DesktopShortcutIconStyled,
  DesktopShortcutLabelStyled,
  DesktopShortcutStyled,
} from './index.styles'
import type { DesktopShortcutProps } from './interfaces'

/** Отображает ярлык приложения и открывает его по нажатию. */
export const DesktopShortcut: React.FC<DesktopShortcutProps> = ({
  icon,
  label,
  onOpen,
}) => {
  const ref = useRef<HTMLButtonElement>(null)
  const { buttonProps } = useButton(
    { elementType: 'button', onPress: onOpen, type: 'button' },
    ref,
  )

  return (
    <DesktopShortcutStyled
      {...buttonProps}
      ref={ref}
      title={`Открыть: ${label}`}
    >
      <DesktopShortcutIconStyled aria-hidden="true">
        {icon}
      </DesktopShortcutIconStyled>
      <DesktopShortcutLabelStyled>{label}</DesktopShortcutLabelStyled>
    </DesktopShortcutStyled>
  )
}
