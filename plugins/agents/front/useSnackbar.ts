import { useContext } from 'react'

import { SnackbarContext } from './SnackbarProvider/context'
import type { SnackbarContextValue } from './SnackbarProvider/interfaces'

/** Возвращает контекст уведомлений плагина или undefined вне провайдера. */
export const useSnackbar = (): SnackbarContextValue | undefined =>
  useContext(SnackbarContext)
