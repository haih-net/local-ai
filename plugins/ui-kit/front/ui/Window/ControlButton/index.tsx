import type { ReactNode } from 'react'
import type React from 'react'
import { useRef } from 'react'
import { useButton } from 'react-aria'

import { WindowControlButtonStyled } from './index.styles'

interface WindowControlButtonProps {
  action?: 'close'
  children: ReactNode
  label: string
  onPress: () => void
}

/** Отображает доступную кнопку управления состоянием окна. */
export const WindowControlButton: React.FC<WindowControlButtonProps> = ({
  action,
  children,
  label,
  onPress,
}) => {
  const ref = useRef<HTMLButtonElement>(null)
  const { buttonProps } = useButton(
    { 'aria-label': label, elementType: 'button', onPress, type: 'button' },
    ref,
  )

  return (
    <WindowControlButtonStyled
      {...buttonProps}
      data-action={action}
      ref={ref}
      title={label}
    >
      {children}
    </WindowControlButtonStyled>
  )
}
