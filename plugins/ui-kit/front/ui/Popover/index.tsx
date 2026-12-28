import type React from 'react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'

import type { PopoverProps } from './interfaces'
import {
  PopoverPanelStyled,
  PopoverStyled,
  PopoverTriggerStyled,
} from './index.styles'

/** Показывает всплывающую панель по клику на кнопку-триггер и закрывает её по клику вне и Escape. */
export const Popover: React.FC<PopoverProps> = ({
  children,
  isDisabled = false,
  isOpen,
  label,
  onOpenChange,
  placement = 'bottom-start',
  trigger,
}) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const open = isOpen ?? uncontrolledOpen

  /** Меняет состояние панели и уведомляет управляющего родителя. */
  const setOpen = useCallback(
    (next: boolean): void => {
      if (isOpen === undefined) {
        setUncontrolledOpen(next)
      }
      onOpenChange?.(next)
    },
    [isOpen, onOpenChange],
  )

  useEffect(() => {
    if (!open) {
      return undefined
    }

    /** Закрывает панель при клике вне её области. */
    const handlePointerDown = (event: MouseEvent): void => {
      if (
        containerRef.current !== null &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false)
      }
    }

    /** Закрывает панель по Escape и возвращает фокус на кнопку-триггер. */
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, setOpen])

  /** Открывает или закрывает панель по нажатию на кнопку-триггер. */
  const handleToggle = useCallback((): void => {
    setOpen(!open)
  }, [open, setOpen])

  return (
    <PopoverStyled ref={containerRef}>
      <PopoverTriggerStyled
        aria-controls={open ? panelId : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={label}
        disabled={isDisabled}
        onClick={handleToggle}
        ref={triggerRef}
        type="button"
      >
        {trigger}
      </PopoverTriggerStyled>
      {open ? (
        <PopoverPanelStyled
          aria-label={label}
          data-placement={placement}
          id={panelId}
          role="dialog"
        >
          {children}
        </PopoverPanelStyled>
      ) : null}
    </PopoverStyled>
  )
}
