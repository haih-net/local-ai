import type React from 'react'
import { useCallback, useEffect } from 'react'

import type { SystemShellShortcutMenuProps } from './interfaces'
import {
  SystemShellShortcutMenuBackdropStyled,
  SystemShellShortcutMenuButtonStyled,
  SystemShellShortcutMenuStyled,
} from './index.styles'

/** Показывает действия ярлыка рабочего стола и закрывается по Escape. */
export const SystemShellShortcutMenu: React.FC<
  SystemShellShortcutMenuProps
> = ({ state, onOpen, onEdit, onDelete, onClose }) => {
  useEffect(() => {
    /** Закрывает меню по клавише Escape. */
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  /** Открывает цель выбранного ярлыка. */
  const handleOpen = useCallback((): void => {
    onOpen(state.item)
    onClose()
  }, [onClose, onOpen, state.item])

  /** Открывает диалог изменения сохранённого ярлыка. */
  const handleEdit = useCallback((): void => {
    if (state.item.shortcutId !== undefined) {
      onEdit(state.item.shortcutId)
    }
    onClose()
  }, [onClose, onEdit, state.item.shortcutId])

  /** Удаляет сохранённый ярлык. */
  const handleDelete = useCallback((): void => {
    if (state.item.shortcutId !== undefined) {
      onDelete(state.item.shortcutId)
    }
    onClose()
  }, [onClose, onDelete, state.item.shortcutId])

  return (
    <>
      <SystemShellShortcutMenuBackdropStyled onClick={onClose} />
      <SystemShellShortcutMenuStyled
        aria-label="Действия ярлыка"
        role="menu"
        style={{ left: state.x, top: state.y }}
      >
        <SystemShellShortcutMenuButtonStyled
          onClick={handleOpen}
          role="menuitem"
          type="button"
        >
          Открыть
        </SystemShellShortcutMenuButtonStyled>
        {state.item.shortcutId === undefined ? null : (
          <>
            <SystemShellShortcutMenuButtonStyled
              onClick={handleEdit}
              role="menuitem"
              type="button"
            >
              Изменить
            </SystemShellShortcutMenuButtonStyled>
            <SystemShellShortcutMenuButtonStyled
              data-variant="danger"
              onClick={handleDelete}
              role="menuitem"
              type="button"
            >
              Удалить
            </SystemShellShortcutMenuButtonStyled>
          </>
        )}
      </SystemShellShortcutMenuStyled>
    </>
  )
}
