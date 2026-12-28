import type React from 'react'
import { useCallback } from 'react'

import type { SystemAppComponentProps } from '@local-ai/plugin-contracts/front'
import { openSystemApp } from '@local-ai/plugin-contracts/front'
import { Button } from '@local-ai/ui-kit'

import type { AgentSummary } from '../api/contracts'
import { MainAgentAppChat } from './Chat'
import { useMainAgentSelection } from './hooks/useMainAgentSelection'
import { MainAgentAppOnboarding } from './Onboarding'
import {
  MainAgentAppStateActionsStyled,
  MainAgentAppStateErrorStyled,
  MainAgentAppStateTextStyled,
  MainAgentAppStateTitleStyled,
  MainAgentAppStyled,
} from './index.styles'

/** Открывает окно «ИИ-Агент» для выбранного или явно указанного агента. */
export const MainAgentApp: React.FC<SystemAppComponentProps> = ({ params }) => {
  const { state, reload, dismissOnboarding, selectAgent } =
    useMainAgentSelection(params?.agentId)

  /** Открывает приложение управления агентами. */
  const handleOpenAgents = useCallback((): void => {
    openSystemApp('agents')
  }, [])

  /** Переключает окно на только что созданного агента. */
  const handleCreated = useCallback(
    (agent: AgentSummary): void => {
      selectAgent(agent)
    },
    [selectAgent],
  )

  if (state.status === 'ready') {
    return (
      <MainAgentAppChat
        agent={state.agent}
        newDialogId={params?.newDialogId}
        sessionId={params?.sessionId}
      />
    )
  }

  if (state.status === 'no-agents') {
    return (
      <MainAgentAppOnboarding
        dismissed={state.dismissed}
        onCreated={handleCreated}
        onDismiss={dismissOnboarding}
      />
    )
  }

  if (state.status === 'loading') {
    return (
      <MainAgentAppStyled>
        <MainAgentAppStateTextStyled role="status">
          Загрузка агента…
        </MainAgentAppStateTextStyled>
      </MainAgentAppStyled>
    )
  }

  if (state.status === 'error') {
    return (
      <MainAgentAppStyled>
        <MainAgentAppStateTitleStyled>
          Не удалось загрузить агента
        </MainAgentAppStateTitleStyled>
        <MainAgentAppStateErrorStyled role="alert">
          {state.message}
        </MainAgentAppStateErrorStyled>
        <MainAgentAppStateActionsStyled>
          <Button onPress={reload} variant="primary">
            Повторить
          </Button>
        </MainAgentAppStateActionsStyled>
      </MainAgentAppStyled>
    )
  }

  return (
    <MainAgentAppStyled>
      <MainAgentAppStateTitleStyled>
        Агент не настроен
      </MainAgentAppStateTitleStyled>
      <MainAgentAppStateTextStyled>
        Агент с идентификатором {state.agentId} не найден. Возможно, он был
        удалён или ещё не создан.
      </MainAgentAppStateTextStyled>
      <MainAgentAppStateActionsStyled>
        <Button onPress={handleOpenAgents} variant="primary">
          Открыть «Агенты»
        </Button>
      </MainAgentAppStateActionsStyled>
    </MainAgentAppStyled>
  )
}
