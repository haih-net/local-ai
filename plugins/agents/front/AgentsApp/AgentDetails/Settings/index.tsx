import type React from 'react'
import { useCallback } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { AgentsAppAgentDetailsSettingsProps } from '../../interfaces'
import {
  AgentsAppAgentDetailsActionsStyled,
  AgentsAppAgentDetailsListStyled,
  AgentsAppAgentDetailsTermStyled,
  AgentsAppAgentDetailsValueStyled,
} from '../index.styles'
import { AgentsAppAgentDetailsSettingsStyled } from './index.styles'

/** Показывает свойства и действия выбранного агента. */
export const AgentsAppAgentDetailsSettings: React.FC<
  AgentsAppAgentDetailsSettingsProps
> = ({ agent, onOpenConfig, onEdit, onDelete }) => {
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
    <AgentsAppAgentDetailsSettingsStyled>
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
    </AgentsAppAgentDetailsSettingsStyled>
  )
}
