import type React from 'react'
import { useCallback } from 'react'

import { Button } from '@local-ai/ui-kit'

import { AgentDialogRow } from '../../../AgentDialogRow'
import type { AgentDialogSummary } from '../../../api/contracts'
import type { AgentsAppAgentDialogsProps } from '../../interfaces'
import {
  AgentsAppAgentDetailsDialogsActionsStyled,
  AgentsAppAgentDetailsDialogsErrorStyled,
  AgentsAppAgentDetailsDialogsHeaderStyled,
  AgentsAppAgentDetailsDialogsListStyled,
  AgentsAppAgentDetailsDialogsStatusStyled,
  AgentsAppAgentDetailsDialogsStyled,
  AgentsAppAgentDetailsDialogsTitleStyled,
} from './index.styles'

/** Показывает диалоги агента с состояниями загрузки, пустоты и ошибки. */
export const AgentsAppAgentDetailsDialogs: React.FC<
  AgentsAppAgentDialogsProps
> = ({ dialogsState, onOpenDialog, onNewDialog, onRetry }) => {
  /** Открывает диалог по нажатию на его текст. */
  const handleOpenDialog = useCallback(
    (dialog: AgentDialogSummary): void => {
      onOpenDialog(dialog.id)
    },
    [onOpenDialog],
  )

  return (
    <AgentsAppAgentDetailsDialogsStyled>
      <AgentsAppAgentDetailsDialogsHeaderStyled>
        <AgentsAppAgentDetailsDialogsTitleStyled>
          Диалоги
        </AgentsAppAgentDetailsDialogsTitleStyled>
        <Button onPress={onNewDialog} size="small" variant="primary">
          Новый диалог
        </Button>
      </AgentsAppAgentDetailsDialogsHeaderStyled>
      {dialogsState.status === 'loading' ? (
        <AgentsAppAgentDetailsDialogsStatusStyled role="status">
          Загрузка диалогов…
        </AgentsAppAgentDetailsDialogsStatusStyled>
      ) : null}
      {dialogsState.status === 'error' ? (
        <>
          <AgentsAppAgentDetailsDialogsErrorStyled role="alert">
            {dialogsState.message}
          </AgentsAppAgentDetailsDialogsErrorStyled>
          <AgentsAppAgentDetailsDialogsActionsStyled>
            <Button onPress={onRetry} size="small">
              Повторить
            </Button>
          </AgentsAppAgentDetailsDialogsActionsStyled>
        </>
      ) : null}
      {dialogsState.status === 'ready' && dialogsState.dialogs.length === 0 ? (
        <AgentsAppAgentDetailsDialogsStatusStyled>
          Пока нет диалогов.
        </AgentsAppAgentDetailsDialogsStatusStyled>
      ) : null}
      {dialogsState.status === 'ready' && dialogsState.dialogs.length > 0 ? (
        <AgentsAppAgentDetailsDialogsListStyled aria-label="Диалоги агента">
          {dialogsState.dialogs.map((dialog) => (
            <li key={dialog.id}>
              <AgentDialogRow dialog={dialog} onOpen={handleOpenDialog} />
            </li>
          ))}
        </AgentsAppAgentDetailsDialogsListStyled>
      ) : null}
    </AgentsAppAgentDetailsDialogsStyled>
  )
}
