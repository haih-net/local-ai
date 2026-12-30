import { Bot } from 'lucide-react'
import type React from 'react'
import { useCallback, useRef, useState } from 'react'

import { openSystemApp } from '@local-ai/plugin-contracts/front'
import { Button } from '@local-ai/ui-kit'

import { AgentQuickSettings } from '../../AgentQuickSettings'
import { AgentWizard } from '../../AgentWizard'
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

/** Показывает онбординг первого агента и переход к расширенным настройкам. */
export const MainAgentAppOnboarding: React.FC<MainAgentOnboardingProps> = ({
  dismissed,
  onCreated,
  onDismiss,
}) => {
  const [isWizardOpen, setIsWizardOpen] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string>()
  const settingsRef = useRef<AgentConfigDocument>({})

  /** Открывает пошаговый мастер расширенной настройки. */
  const handleOpenWizard = useCallback((): void => {
    setIsWizardOpen(true)
    setError(undefined)
  }, [])

  /** Возвращает окно из мастера к онбордингу. */
  const handleCancelWizard = useCallback((): void => {
    setIsWizardOpen(false)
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

  if (isWizardOpen) {
    return (
      <AgentWizard
        defaultConfigScope="global"
        defaultName="ИИ-Агент"
        mode="create"
        onCancel={handleCancelWizard}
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
        <Button isDisabled={isCreating} onPress={handleOpenWizard}>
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
