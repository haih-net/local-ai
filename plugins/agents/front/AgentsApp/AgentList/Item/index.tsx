import type React from 'react'
import { useCallback } from 'react'

import type { AgentsAppAgentListItemProps } from '../../interfaces'
import {
  AgentsAppAgentListItemFolderStyled,
  AgentsAppAgentListItemNameStyled,
  AgentsAppAgentListItemSelectStyled,
  AgentsAppAgentListItemStyled,
  AgentsAppAgentListItemTextStyled,
} from './index.styles'

/** Отображает одного агента в списке; клик по строке выбирает агента. */
export const AgentsAppAgentListItem: React.FC<AgentsAppAgentListItemProps> = ({
  agent,
  active,
  onSelect,
}) => {
  /** Выбирает агента для просмотра деталей. */
  const handleSelect = useCallback((): void => {
    onSelect(agent.id)
  }, [agent.id, onSelect])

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
    </AgentsAppAgentListItemStyled>
  )
}
