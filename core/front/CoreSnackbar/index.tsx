import type React from 'react'
import { useRef } from 'react'
import { useButton } from 'react-aria'

import {
  CoreSnackbarDismissButtonStyled,
  CoreSnackbarMessageStyled,
  CoreSnackbarStyled,
} from './index.styles'
import type { CoreSnackbarProps } from './interfaces'

/** Показывает сообщение ядра с необязательной кнопкой закрытия. */
export const CoreSnackbar: React.FC<CoreSnackbarProps> = ({
  children,
  dismissLabel = 'Скрыть',
  onDismiss,
}) => {
  const dismissButtonRef = useRef<HTMLButtonElement>(null)
  const { buttonProps } = useButton({ onPress: onDismiss }, dismissButtonRef)

  return (
    <CoreSnackbarStyled role="alert">
      <CoreSnackbarMessageStyled>{children}</CoreSnackbarMessageStyled>
      {onDismiss === undefined ? null : (
        <CoreSnackbarDismissButtonStyled
          {...buttonProps}
          ref={dismissButtonRef}
        >
          {dismissLabel}
        </CoreSnackbarDismissButtonStyled>
      )}
    </CoreSnackbarStyled>
  )
}
