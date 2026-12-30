import type React from 'react'
import { useRef } from 'react'
import { useButton } from 'react-aria'

import { DockButtonStyled } from './index.styles'
import type { DockButtonProps } from './interfaces'

/** Отображает кнопку приложения в доке с иконкой, title и индикаторами состояния. */
export const DockButton: React.FC<DockButtonProps> = ({
  active = false,
  icon,
  label,
  running = false,
  ...ariaProps
}) => {
  const ref = useRef<HTMLButtonElement>(null)
  const { buttonProps } = useButton(
    { ...ariaProps, elementType: 'button', type: ariaProps.type ?? 'button' },
    ref,
  )

  return (
    <DockButtonStyled
      {...buttonProps}
      aria-label={label}
      aria-pressed={active}
      data-active={active}
      data-running={running}
      ref={ref}
      title={label}
    >
      {icon}
    </DockButtonStyled>
  )
}
