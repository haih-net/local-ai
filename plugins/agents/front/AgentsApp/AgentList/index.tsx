import { Plus } from 'lucide-react'
import type React from 'react'

import { Button } from '@local-ai/ui-kit'

import type { AgentsAppAgentListProps } from '../interfaces'
import { AgentsAppAgentListItem } from './Item'
import {
  AgentsAppAgentListEmptyStyled,
  AgentsAppAgentListHeaderStyled,
  AgentsAppAgentListItemsStyled,
  AgentsAppAgentListStyled,
  AgentsAppAgentListTitleStyled,
} from './index.styles'

/** Отображает список настроенных агентов и кнопку создания. */
export const AgentsAppAgentList: React.FC<AgentsAppAgentListProps> = ({
  agents,
  activeAgentId,
  onSelect,
  onOpen,
  onCreate,
}) => {
  return (
    <AgentsAppAgentListStyled>
      <AgentsAppAgentListHeaderStyled>
        <AgentsAppAgentListTitleStyled>
          {`Агенты · ${String(agents.length)}`}
        </AgentsAppAgentListTitleStyled>
        <Button
          icon={<Plus aria-hidden="true" />}
          onPress={onCreate}
          size="small"
          variant="primary"
        >
          Создать
        </Button>
      </AgentsAppAgentListHeaderStyled>
      {agents.length === 0 ? (
        <AgentsAppAgentListEmptyStyled>
          Ни один агент ещё не настроен.
        </AgentsAppAgentListEmptyStyled>
      ) : (
        <AgentsAppAgentListItemsStyled>
          {agents.map((agent) => (
            <AgentsAppAgentListItem
              active={agent.id === activeAgentId}
              agent={agent}
              key={agent.id}
              onOpen={onOpen}
              onSelect={onSelect}
            />
          ))}
        </AgentsAppAgentListItemsStyled>
      )}
    </AgentsAppAgentListStyled>
  )
}
