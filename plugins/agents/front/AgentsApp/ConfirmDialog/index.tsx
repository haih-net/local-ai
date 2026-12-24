import type React from 'react'
import { useCallback } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { AgentsAppConfirmDialogProps } from '../interfaces'
import {
  AgentsAppConfirmDialogActionsStyled,
  AgentsAppConfirmDialogBackdropStyled,
  AgentsAppConfirmDialogStyled,
  AgentsAppConfirmDialogTextStyled,
  AgentsAppConfirmDialogTitleStyled,
} from './index.styles'

/** Подтверждает удаление агента без удаления его конфигурации. */
export const AgentsAppConfirmDialog: React.FC<AgentsAppConfirmDialogProps> = ({
  agent,
  isDeleting,
  onConfirm,
  onCancel,
}) => {
  /** Подтверждает удаление выбранного агента. */
  const handleConfirm = useCallback((): void => {
    onConfirm(agent.id)
  }, [agent.id, onConfirm])

  return (
    <AgentsAppConfirmDialogBackdropStyled>
      <AgentsAppConfirmDialogStyled
        aria-label="Удалить агента?"
        aria-modal="true"
        role="dialog"
      >
        <AgentsAppConfirmDialogTitleStyled>
          Удалить агента «{agent.name}»?
        </AgentsAppConfirmDialogTitleStyled>
        <AgentsAppConfirmDialogTextStyled>
          Запись агента будет удалена без возможности восстановления.
          Конфигурация и её профиль останутся на диске.
        </AgentsAppConfirmDialogTextStyled>
        <AgentsAppConfirmDialogActionsStyled>
          <Button isDisabled={isDeleting} onPress={onCancel} variant="ghost">
            Отмена
          </Button>
          <Button
            isDisabled={isDeleting}
            onPress={handleConfirm}
            variant="danger"
          >
            Удалить
          </Button>
        </AgentsAppConfirmDialogActionsStyled>
      </AgentsAppConfirmDialogStyled>
    </AgentsAppConfirmDialogBackdropStyled>
  )
}
