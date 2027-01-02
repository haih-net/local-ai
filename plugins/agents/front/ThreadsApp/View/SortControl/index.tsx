import type React from 'react'
import { useCallback } from 'react'

import type {
  AgentDialogSortDirection,
  AgentDialogSortField,
} from '../../../api/contracts'
import type { ThreadsAppSortControlProps } from './interfaces'
import {
  ThreadsAppSortControlButtonStyled,
  ThreadsAppSortControlLabelStyled,
  ThreadsAppSortControlRowStyled,
  ThreadsAppSortControlStyled,
} from './index.styles'

/** Поля сортировки тредов в порядке показа кнопок. */
const SORT_FIELDS: readonly {
  readonly field: AgentDialogSortField
  readonly label: string
}[] = [
  { field: 'UPDATED_AT', label: 'Дата обновления' },
  { field: 'CREATED_AT', label: 'Дата создания' },
  { field: 'TOKENS_USED', label: 'Токены' },
  { field: 'TITLE', label: 'Название' },
]

/** Направления сортировки тредов в порядке показа кнопок. */
const SORT_DIRECTIONS: readonly {
  readonly direction: AgentDialogSortDirection
  readonly label: string
}[] = [
  { direction: 'DESC', label: 'По убыванию' },
  { direction: 'ASC', label: 'По возрастанию' },
]

/** Выбирает поле и направление сортировки тредов; выбор уходит в запрос явно. */
export const ThreadsAppSortControl: React.FC<ThreadsAppSortControlProps> = ({
  field,
  direction,
  onChangeField,
  onChangeDirection,
}) => {
  /** Передаёт выбранное поле сортировки из атрибута нажатой кнопки. */
  const handleFieldClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      const next = event.currentTarget.dataset.field

      if (next !== undefined) {
        onChangeField(next as AgentDialogSortField)
      }
    },
    [onChangeField],
  )

  /** Передаёт выбранное направление сортировки из атрибута нажатой кнопки. */
  const handleDirectionClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      const next = event.currentTarget.dataset.direction

      if (next !== undefined) {
        onChangeDirection(next as AgentDialogSortDirection)
      }
    },
    [onChangeDirection],
  )

  return (
    <ThreadsAppSortControlStyled>
      <ThreadsAppSortControlRowStyled
        aria-label="Сортировка тредов"
        role="group"
      >
        <ThreadsAppSortControlLabelStyled>
          Сортировка:
        </ThreadsAppSortControlLabelStyled>
        {SORT_FIELDS.map((option) => (
          <ThreadsAppSortControlButtonStyled
            aria-pressed={option.field === field}
            data-field={option.field}
            key={option.field}
            onClick={handleFieldClick}
            type="button"
          >
            {option.label}
          </ThreadsAppSortControlButtonStyled>
        ))}
      </ThreadsAppSortControlRowStyled>
      <ThreadsAppSortControlRowStyled
        aria-label="Направление сортировки"
        role="group"
      >
        {SORT_DIRECTIONS.map((option) => (
          <ThreadsAppSortControlButtonStyled
            aria-pressed={option.direction === direction}
            data-direction={option.direction}
            key={option.direction}
            onClick={handleDirectionClick}
            type="button"
          >
            {option.label}
          </ThreadsAppSortControlButtonStyled>
        ))}
      </ThreadsAppSortControlRowStyled>
    </ThreadsAppSortControlStyled>
  )
}
