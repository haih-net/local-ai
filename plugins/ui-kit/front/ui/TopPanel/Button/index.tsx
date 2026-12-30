import type React from 'react'
import { useRef } from 'react'
import { useButton } from 'react-aria'

import { TopPanelButtonStyled } from './index.styles'
import type { TopPanelButtonProps } from './interfaces'

/** Отображает иконку верхней системной панели с title и доступным именем. */
export const TopPanelButton: React.FC<TopPanelButtonProps> = ({
  active = false,
  buttonId,
  icon,
  label,
  ...ariaProps
}) => {
  const ref = useRef<HTMLButtonElement>(null)
  const { buttonProps } = useButton(
    { ...ariaProps, elementType: 'button', type: ariaProps.type ?? 'button' },
    ref,
  )

  return (
    <TopPanelButtonStyled
      {...buttonProps}
      aria-label={label}
      aria-pressed={active}
      data-active={active}
      id={buttonId}
      ref={ref}
      title={label}
    >
      {icon}
    </TopPanelButtonStyled>
  )
}
