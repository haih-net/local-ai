import type React from 'react'
import { useRef } from 'react'
import { useButton } from 'react-aria'

import { ButtonIconStyled, ButtonStyled } from './index.styles'
import type { ButtonProps } from './interfaces'

/** Отображает кнопку с необязательной иконкой и визуальным вариантом. */
export const Button: React.FC<ButtonProps> = ({
  children,
  icon,
  isRound = false,
  size = 'medium',
  variant = 'default',
  ...ariaProps
}) => {
  const ref = useRef<HTMLButtonElement>(null)
  const { buttonProps, isPressed } = useButton(
    { ...ariaProps, elementType: 'button', type: ariaProps.type ?? 'button' },
    ref,
  )

  return (
    <ButtonStyled
      {...buttonProps}
      data-pressed={isPressed}
      data-round={isRound}
      data-size={size}
      data-variant={variant}
      ref={ref}
    >
      {icon ? (
        <ButtonIconStyled aria-hidden="true">{icon}</ButtonIconStyled>
      ) : null}
      {children}
    </ButtonStyled>
  )
}
