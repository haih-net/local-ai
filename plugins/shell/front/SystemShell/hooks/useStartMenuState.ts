import { useCallback, useState } from 'react'

import type { StartMenuState } from '../interfaces'

/** Управляет открытием и закрытием главного меню. */
export const useStartMenuState = (): StartMenuState => {
  const [isOpen, setIsOpen] = useState(false)

  /** Закрывает главное меню. */
  const close = useCallback(() => setIsOpen(false), [])

  /** Переключает видимость главного меню. */
  const toggle = useCallback(() => setIsOpen((open) => !open), [])

  return { close, isOpen, toggle }
}
