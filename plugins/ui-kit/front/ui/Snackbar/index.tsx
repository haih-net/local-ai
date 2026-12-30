import { X } from 'lucide-react'
import type React from 'react'

import { Button } from '../Button'
import type { SnackbarProps } from './interfaces'
import { SnackbarMessageStyled, SnackbarStyled } from './index.styles'

/** Показывает уведомление с сообщением, вариантом и кнопкой закрытия. */
export const Snackbar: React.FC<SnackbarProps> = ({
  message,
  variant = 'info',
  dismissLabel = 'Закрыть уведомление',
  onDismiss,
}) => (
  <SnackbarStyled
    data-variant={variant}
    role={variant === 'error' || variant === 'warning' ? 'alert' : 'status'}
  >
    <SnackbarMessageStyled>{message}</SnackbarMessageStyled>
    {onDismiss === undefined ? null : (
      <Button
        aria-label={dismissLabel}
        icon={<X aria-hidden="true" />}
        onPress={onDismiss}
        size="small"
        variant="ghost"
      />
    )}
  </SnackbarStyled>
)
