import type React from 'react'
import { useCallback } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { AgentsAppAgentDetailsProps } from '../interfaces'
import { AgentsAppAgentDetailsDialogs } from './Dialogs'
import {
  AgentsAppAgentDetailsActionsStyled,
  AgentsAppAgentDetailsHeaderStyled,
  AgentsAppAgentDetailsListStyled,
  AgentsAppAgentDetailsNameStyled,
  AgentsAppAgentDetailsStyled,
  AgentsAppAgentDetailsTermStyled,
  AgentsAppAgentDetailsValueStyled,
} from './index.styles'

/** Отображает свойства, диалоги и управление выбранным агентом. */
export const AgentsAppAgentDetails: React.FC<AgentsAppAgentDetailsProps> = ({
  agent,
  dialogsState,
  onOpenDialog,
  onNewDialog,
  onRetryDialogs,
  onOpenConfig,
  onEdit,
  onDelete,
}) => {
  /** Открывает форму редактирования выбранного агента. */
  const handleEdit = useCallback((): void => {
    onEdit(agent.id)
  }, [agent.id, onEdit])

  /** Запрашивает удаление выбранного агента. */
  const handleDelete = useCallback((): void => {
    onDelete(agent.id)
  }, [agent.id, onDelete])

  /** Открывает приложение конфигураций на назначенной агенту конфигурации. */
  const handleOpenConfig = useCallback((): void => {
    onOpenConfig(agent.configId)
  }, [agent.configId, onOpenConfig])

  return (
    <AgentsAppAgentDetailsStyled>
      <AgentsAppAgentDetailsHeaderStyled>
        <AgentsAppAgentDetailsNameStyled>
          {agent.name}
        </AgentsAppAgentDetailsNameStyled>
      </AgentsAppAgentDetailsHeaderStyled>
      <AgentsAppAgentDetailsActionsStyled>
        <Button onPress={handleEdit} size="small">
          Изменить
        </Button>
        <Button onPress={handleOpenConfig} size="small">
          Настроить конфигурацию
        </Button>
        <Button onPress={handleDelete} size="small" variant="danger">
          Удалить
        </Button>
      </AgentsAppAgentDetailsActionsStyled>
      <AgentsAppAgentDetailsListStyled>
        <AgentsAppAgentDetailsTermStyled>
          Идентификатор
        </AgentsAppAgentDetailsTermStyled>
        <AgentsAppAgentDetailsValueStyled>
          {agent.id}
        </AgentsAppAgentDetailsValueStyled>
        <AgentsAppAgentDetailsTermStyled>
          Конфигурация
        </AgentsAppAgentDetailsTermStyled>
        <AgentsAppAgentDetailsValueStyled>
          {agent.configName}
        </AgentsAppAgentDetailsValueStyled>
        <AgentsAppAgentDetailsTermStyled>
          Индивидуальные настройки
        </AgentsAppAgentDetailsTermStyled>
        <AgentsAppAgentDetailsValueStyled>
          {Object.keys(agent.settings ?? {}).length === 0
            ? 'Нет — используются настройки конфигурации'
            : `Заданы (${String(Object.keys(agent.settings ?? {}).length)})`}
        </AgentsAppAgentDetailsValueStyled>
      </AgentsAppAgentDetailsListStyled>
      <AgentsAppAgentDetailsDialogs
        dialogsState={dialogsState}
        onNewDialog={onNewDialog}
        onOpenDialog={onOpenDialog}
        onRetry={onRetryDialogs}
      />
    </AgentsAppAgentDetailsStyled>
  )
}
