import type React from 'react'
import { useCallback } from 'react'

import { describeConfigFolder } from '../../configFolder'
import { describeConfigSummary } from '../../configSummary'
import type { AgentWizardConfigCardProps } from './interfaces'
import {
  AgentWizardConfigCardMetaStyled,
  AgentWizardConfigCardNameStyled,
  AgentWizardConfigCardStyled,
} from './index.styles'

/** Показывает существующую конфигурацию как выбираемую карточку мастера. */
export const AgentWizardConfigCard: React.FC<AgentWizardConfigCardProps> = ({
  configuration,
  selected,
  onSelect,
}) => {
  /** Передаёт выбранную конфигурацию контроллеру мастера. */
  const handleSelect = useCallback((): void => {
    onSelect(configuration.id)
  }, [configuration.id, onSelect])

  return (
    <AgentWizardConfigCardStyled
      aria-pressed={selected}
      onClick={handleSelect}
      type="button"
    >
      <AgentWizardConfigCardNameStyled>
        {configuration.name}
      </AgentWizardConfigCardNameStyled>
      <AgentWizardConfigCardMetaStyled>
        {describeConfigSummary(configuration.config)}
      </AgentWizardConfigCardMetaStyled>
      <AgentWizardConfigCardMetaStyled>
        {describeConfigFolder(configuration.folder)}
      </AgentWizardConfigCardMetaStyled>
    </AgentWizardConfigCardStyled>
  )
}
