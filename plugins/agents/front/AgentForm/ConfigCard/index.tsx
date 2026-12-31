import type React from 'react'
import { useCallback } from 'react'

import { describeConfigFolder } from '../../configFolder'
import { describeConfigSummary } from '../../configSummary'
import type { AgentFormConfigCardProps } from './interfaces'
import {
  AgentFormConfigCardMetaStyled,
  AgentFormConfigCardNameStyled,
  AgentFormConfigCardStyled,
} from './index.styles'

/** Показывает существующую конфигурацию как выбираемую карточку формы агента. */
export const AgentFormConfigCard: React.FC<AgentFormConfigCardProps> = ({
  configuration,
  selected,
  onSelect,
}) => {
  /** Передаёт выбранную конфигурацию контроллеру формы. */
  const handleSelect = useCallback((): void => {
    onSelect(configuration.id)
  }, [configuration.id, onSelect])

  return (
    <AgentFormConfigCardStyled
      aria-pressed={selected}
      onClick={handleSelect}
      type="button"
    >
      <AgentFormConfigCardNameStyled>
        {configuration.name}
      </AgentFormConfigCardNameStyled>
      <AgentFormConfigCardMetaStyled>
        {describeConfigSummary(configuration.config)}
      </AgentFormConfigCardMetaStyled>
      <AgentFormConfigCardMetaStyled>
        {describeConfigFolder(configuration.folder)}
      </AgentFormConfigCardMetaStyled>
    </AgentFormConfigCardStyled>
  )
}
