import { Bot } from 'lucide-react'
import type React from 'react'
import { useCallback, useRef, useState } from 'react'

import { openSystemApp } from '@local-ai/plugin-contracts/front'
import { Button } from '@local-ai/ui-kit'

import { AgentForm } from '../../AgentForm'
import { AgentQuickSettings } from '../../AgentQuickSettings'
import { createDefaultAgent } from '../../api/defaultAgent'
import type { AgentConfigDocument } from '../../api/contracts'
import { GLOBAL_CONFIG_FOLDER } from '../../configFolder'
import type { MainAgentOnboardingProps } from '../interfaces'
import {
  MainAgentAppOnboardingActionsStyled,
  MainAgentAppOnboardingDescriptionStyled,
  MainAgentAppOnboardingErrorStyled,
  MainAgentAppOnboardingIconStyled,
  MainAgentAppOnboardingQuickSettingsStyled,
  MainAgentAppOnboardingStyled,
  MainAgentAppOnboardingTitleStyled,
} from './index.styles'

/** Показывает онбординг первого агента и переход к его форме. */
export const MainAgentAppOnboarding: React.FC<MainAgentOnboardingProps> = ({
  dismissed,
  onCreated,
  onDismiss,
}) => {
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string>()
  const settingsRef = useRef<AgentConfigDocument>({})

  /** Открывает форму агента с полными настройками. */
  const handleOpenForm = useCallback((): void => {
    setIsFormOpen(true)
    setError(undefined)
  }, [])

  /** Возвращает окно из формы агента к онбордингу. */
  const handleCancelForm = useCallback((): void => {
    setIsFormOpen(false)
  }, [])

  /** Тихо запоминает изменённые главные настройки агента. */
  const handleSettingsChange = useCallback(
    (next: AgentConfigDocument): void => {
      settingsRef.current = next
    },
    [],
  )

  /** Создаёт агента с готовой конфигурацией без лишних шагов. */
  const handleCreateDefault = useCallback((): void => {
    setIsCreating(true)
    setError(undefined)
    void createDefaultAgent(settingsRef.current)
      .then((agent) => onCreated(agent))
      .catch((reason: unknown) => {
        setError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось создать агента',
        )
      })
      .finally(() => setIsCreating(false))
  }, [onCreated])

  /** Открывает приложение управления агентами. */
  const handleOpenAgents = useCallback((): void => {
    openSystemApp('agents')
  }, [])

  if (isFormOpen) {
    return (
      <AgentForm
        defaultConfigScope="global"
        defaultName="ИИ-Агент"
        mode="create"
        onCancel={handleCancelForm}
        onSaved={onCreated}
        title="Настройка агента"
      />
    )
  }

  return (
    <MainAgentAppOnboardingStyled>
      <MainAgentAppOnboardingIconStyled aria-hidden="true">
        <Bot />
      </MainAgentAppOnboardingIconStyled>
      <MainAgentAppOnboardingTitleStyled>
        Ни один агент ещё не настроен
      </MainAgentAppOnboardingTitleStyled>
      <MainAgentAppOnboardingDescriptionStyled>
        {dismissed
          ? 'Создайте агента, чтобы начать диалог. Он получит готовую конфигурацию Codex с провайдером Polza.ai.'
          : 'Создать агента? Он сразу получит рабочую конфигурацию Codex с провайдером Polza.ai и моделью по умолчанию.'}
      </MainAgentAppOnboardingDescriptionStyled>
      {error === undefined ? null : (
        <MainAgentAppOnboardingErrorStyled role="alert">
          {error}
        </MainAgentAppOnboardingErrorStyled>
      )}
      <MainAgentAppOnboardingQuickSettingsStyled>
        <AgentQuickSettings
          disabled={isCreating}
          folder={GLOBAL_CONFIG_FOLDER}
          onChange={handleSettingsChange}
          settings={settingsRef.current}
        />
      </MainAgentAppOnboardingQuickSettingsStyled>
      <MainAgentAppOnboardingActionsStyled>
        <Button
          isDisabled={isCreating}
          onPress={handleCreateDefault}
          variant="primary"
        >
          {dismissed ? 'Создать агента' : 'Да, создать'}
        </Button>
        <Button isDisabled={isCreating} onPress={handleOpenForm}>
          Расширенные настройки
        </Button>
        {dismissed ? (
          <Button onPress={handleOpenAgents} variant="ghost">
            Открыть «Агенты»
          </Button>
        ) : (
          <Button isDisabled={isCreating} onPress={onDismiss} variant="ghost">
            Не сейчас
          </Button>
        )}
      </MainAgentAppOnboardingActionsStyled>
    </MainAgentAppOnboardingStyled>
  )
}
