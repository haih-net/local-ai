import { MoreVertical } from 'lucide-react'
import type React from 'react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'

import type { MainAgentAppChatAgentMenuProps } from '../../interfaces'
import {
  MainAgentAppChatAgentMenuActionStyled,
  MainAgentAppChatAgentMenuListStyled,
  MainAgentAppChatAgentMenuPanelStyled,
  MainAgentAppChatAgentMenuRowStyled,
  MainAgentAppChatAgentMenuStyled,
  MainAgentAppChatAgentMenuTermStyled,
  MainAgentAppChatAgentMenuTriggerStyled,
  MainAgentAppChatAgentMenuValueStyled,
} from './index.styles'

/** Показывает выпадающее меню с данными агента: имя, конфигурацию и id. */
export const MainAgentAppChatAgentMenu: React.FC<
  MainAgentAppChatAgentMenuProps
> = ({ agent }) => {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!isOpen) {
      return
    }

    /** Закрывает меню при клике вне его области. */
    const handlePointerDown = (event: MouseEvent): void => {
      if (
        containerRef.current !== null &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    /** Закрывает меню по клавише Escape. */
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  /** Открывает или скрывает меню с данными агента. */
  const handleToggle = useCallback((): void => {
    setIsOpen((current) => !current)
  }, [])

  /** Копирует идентификатор агента и закрывает меню. */
  const handleCopyId = useCallback((): void => {
    if (typeof navigator !== 'undefined' && navigator.clipboard !== undefined) {
      void navigator.clipboard.writeText(agent.id).catch(() => undefined)
    }
    setIsOpen(false)
  }, [agent.id])

  return (
    <MainAgentAppChatAgentMenuStyled ref={containerRef}>
      <MainAgentAppChatAgentMenuTriggerStyled
        aria-controls={isOpen ? menuId : undefined}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="Данные агента"
        onClick={handleToggle}
        type="button"
      >
        <MoreVertical aria-hidden="true" />
      </MainAgentAppChatAgentMenuTriggerStyled>
      {isOpen ? (
        <MainAgentAppChatAgentMenuPanelStyled
          aria-label="Данные агента"
          id={menuId}
          role="menu"
        >
          <MainAgentAppChatAgentMenuListStyled>
            <MainAgentAppChatAgentMenuRowStyled>
              <MainAgentAppChatAgentMenuTermStyled>
                Имя
              </MainAgentAppChatAgentMenuTermStyled>
              <MainAgentAppChatAgentMenuValueStyled>
                {agent.name}
              </MainAgentAppChatAgentMenuValueStyled>
            </MainAgentAppChatAgentMenuRowStyled>
            <MainAgentAppChatAgentMenuRowStyled>
              <MainAgentAppChatAgentMenuTermStyled>
                Конфигурация
              </MainAgentAppChatAgentMenuTermStyled>
              <MainAgentAppChatAgentMenuValueStyled>
                {agent.configName}
              </MainAgentAppChatAgentMenuValueStyled>
            </MainAgentAppChatAgentMenuRowStyled>
            <MainAgentAppChatAgentMenuRowStyled>
              <MainAgentAppChatAgentMenuTermStyled>
                Идентификатор
              </MainAgentAppChatAgentMenuTermStyled>
              <MainAgentAppChatAgentMenuValueStyled>
                {agent.id}
              </MainAgentAppChatAgentMenuValueStyled>
            </MainAgentAppChatAgentMenuRowStyled>
          </MainAgentAppChatAgentMenuListStyled>
          <MainAgentAppChatAgentMenuActionStyled
            onClick={handleCopyId}
            role="menuitem"
            type="button"
          >
            Скопировать id
          </MainAgentAppChatAgentMenuActionStyled>
        </MainAgentAppChatAgentMenuPanelStyled>
      ) : null}
    </MainAgentAppChatAgentMenuStyled>
  )
}
