import type React from 'react'
import { useCallback } from 'react'

import type { ConfigsAppListItemProps } from '../interfaces'
import {
  ConfigsAppListItemNameStyled,
  ConfigsAppListItemStyled,
  ConfigsAppListItemSummaryStyled,
} from '../index.styles'

/** Отображает одну конфигурацию в списке приложения. */
export const ConfigsAppListItem: React.FC<ConfigsAppListItemProps> = ({
  id,
  name,
  summary,
  active,
  onSelect,
}) => {
  /** Выбирает конфигурацию для просмотра. */
  const handleSelect = useCallback((): void => {
    onSelect(id)
  }, [id, onSelect])

  return (
    <ConfigsAppListItemStyled
      aria-pressed={active}
      onClick={handleSelect}
      type="button"
    >
      <ConfigsAppListItemNameStyled>{name}</ConfigsAppListItemNameStyled>
      <ConfigsAppListItemSummaryStyled>
        {summary}
      </ConfigsAppListItemSummaryStyled>
    </ConfigsAppListItemStyled>
  )
}
