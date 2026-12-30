import type React from 'react'
import { useRef } from 'react'
import { useButton } from 'react-aria'

import {
  CoreSnackbarActionButtonStyled,
  CoreSnackbarActionsStyled,
  CoreSnackbarDismissButtonStyled,
  CoreSnackbarMessageStyled,
  CoreSnackbarStyled,
} from './index.styles'
import type { CoreSnackbarProps } from './interfaces'

/** Показывает сообщение ядра с необязательным действием и кнопкой закрытия. */
export const CoreSnackbar: React.FC<CoreSnackbarProps> = ({
  children,
  actionLabel,
  dismissLabel = 'Скрыть',
  onAction,
  onDismiss,
}) => {
  const dismissButtonRef = useRef<HTMLButtonElement>(null)
  const { buttonProps: dismissButtonProps } = useButton(
    { onPress: onDismiss },
    dismissButtonRef,
  )

  const actionButtonRef = useRef<HTMLButtonElement>(null)
  const { buttonProps: actionButtonProps } = useButton(
    { onPress: onAction },
    actionButtonRef,
  )

  const hasAction = actionLabel !== undefined && onAction !== undefined

  return (
    <CoreSnackbarStyled role="alert">
      <CoreSnackbarMessageStyled>{children}</CoreSnackbarMessageStyled>
      {hasAction || onDismiss !== undefined ? (
        <CoreSnackbarActionsStyled>
          {hasAction ? (
            <CoreSnackbarActionButtonStyled
              {...actionButtonProps}
              ref={actionButtonRef}
            >
              {actionLabel}
            </CoreSnackbarActionButtonStyled>
          ) : null}
          {onDismiss === undefined ? null : (
            <CoreSnackbarDismissButtonStyled
              {...dismissButtonProps}
              ref={dismissButtonRef}
            >
              {dismissLabel}
            </CoreSnackbarDismissButtonStyled>
          )}
        </CoreSnackbarActionsStyled>
      ) : null}
    </CoreSnackbarStyled>
  )
}
