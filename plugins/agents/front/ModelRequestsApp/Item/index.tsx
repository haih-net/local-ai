import type React from 'react'
import { useCallback } from 'react'

import { formatInferenceRequestTime } from '../format'
import type { ModelRequestsAppItemProps } from '../interfaces'
import {
  ModelRequestsAppItemMetaStyled,
  ModelRequestsAppItemStyled,
  ModelRequestsAppItemTitleStyled,
} from './index.styles'

/** Показывает один запрос диалога к модели в списке окна «Запросы к модели». */
export const ModelRequestsAppItem: React.FC<ModelRequestsAppItemProps> = ({
  isSelected,
  onSelect,
  position,
  request,
}) => {
  /** Выбирает запрос в списке. */
  const handleSelect = useCallback((): void => {
    onSelect(request.id)
  }, [onSelect, request.id])

  return (
    <ModelRequestsAppItemStyled
      aria-current={isSelected ? 'true' : undefined}
      data-selected={isSelected}
      onClick={handleSelect}
      type="button"
    >
      <ModelRequestsAppItemTitleStyled>
        Запрос {position}
      </ModelRequestsAppItemTitleStyled>
      <ModelRequestsAppItemMetaStyled>
        {formatInferenceRequestTime(request.createdAt)}
      </ModelRequestsAppItemMetaStyled>
      <ModelRequestsAppItemMetaStyled>
        ход {request.turnId ?? '—'} · попытка {request.attempt}
      </ModelRequestsAppItemMetaStyled>
    </ModelRequestsAppItemStyled>
  )
}
