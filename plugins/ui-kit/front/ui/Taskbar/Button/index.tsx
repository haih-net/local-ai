import type React from 'react'
import { useRef } from 'react'
import { useButton } from 'react-aria'

import { TaskbarButtonLabelStyled, TaskbarButtonStyled } from './index.styles'
import type { TaskbarButtonProps } from './interfaces'

/** Отображает кнопку приложения или меню «Пуск» на панели задач. */
export const TaskbarButton: React.FC<TaskbarButtonProps> = ({
  active = false,
  buttonId,
  emphasis = 'default',
  icon,
  label,
  minimized = false,
  ...ariaProps
}) => {
  const ref = useRef<HTMLButtonElement>(null)
  const { buttonProps } = useButton(
    { ...ariaProps, elementType: 'button', type: ariaProps.type ?? 'button' },
    ref,
  )

  return (
    <TaskbarButtonStyled
      {...buttonProps}
      aria-label={label}
      aria-pressed={active}
      data-active={active}
      data-emphasis={emphasis}
      data-minimized={minimized}
      id={buttonId}
      ref={ref}
      title={label}
    >
      {icon}
      <TaskbarButtonLabelStyled>{label}</TaskbarButtonLabelStyled>
    </TaskbarButtonStyled>
  )
}
