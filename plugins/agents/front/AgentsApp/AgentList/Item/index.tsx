import type React from 'react'
import { useCallback } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { AgentsAppAgentListItemProps } from '../../interfaces'
import {
  AgentsAppAgentListItemFolderStyled,
  AgentsAppAgentListItemNameStyled,
  AgentsAppAgentListItemSelectStyled,
  AgentsAppAgentListItemStyled,
  AgentsAppAgentListItemTextStyled,
} from './index.styles'

/** Отображает одного агента в списке с выбором и действием открытия. */
export const AgentsAppAgentListItem: React.FC<AgentsAppAgentListItemProps> = ({
  agent,
  active,
  onSelect,
  onOpen,
}) => {
  /** Выбирает агента для просмотра деталей. */
  const handleSelect = useCallback((): void => {
    onSelect(agent.id)
  }, [agent.id, onSelect])

  /** Открывает окно диалога с агентом. */
  const handleOpen = useCallback((): void => {
    onOpen(agent.id)
  }, [agent.id, onOpen])

  return (
    <AgentsAppAgentListItemStyled data-active={active}>
      <AgentsAppAgentListItemSelectStyled
        aria-pressed={active}
        onClick={handleSelect}
        type="button"
      >
        <AgentsAppAgentListItemTextStyled>
          <AgentsAppAgentListItemNameStyled>
            {agent.name}
          </AgentsAppAgentListItemNameStyled>
          <AgentsAppAgentListItemFolderStyled>
            Конфигурация: {agent.configName}
          </AgentsAppAgentListItemFolderStyled>
        </AgentsAppAgentListItemTextStyled>
      </AgentsAppAgentListItemSelectStyled>
      <Button onPress={handleOpen} size="small" variant="ghost">
        Открыть
      </Button>
    </AgentsAppAgentListItemStyled>
  )
}
