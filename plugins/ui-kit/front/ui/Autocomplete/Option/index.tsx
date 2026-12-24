import type React from 'react'
import type { MouseEvent } from 'react'
import { useCallback } from 'react'

import type { AutocompleteOptionItemProps } from './interfaces'
import {
  AutocompleteOptionItemDescriptionStyled,
  AutocompleteOptionItemLabelStyled,
  AutocompleteOptionItemStyled,
} from './index.styles'

/** Показывает вариант списка и сообщает о наведении или выборе. */
export const AutocompleteOptionItem: React.FC<AutocompleteOptionItemProps> = ({
  option,
  index,
  id,
  active,
  selected,
  onSelect,
  onActive,
}) => {
  /** Не даёт полю потерять фокус до обработки выбора. */
  const handleMouseDown = useCallback(
    (event: MouseEvent<HTMLLIElement>): void => {
      event.preventDefault()
    },
    [],
  )

  /** Делает вариант активным при наведении указателя. */
  const handleMouseEnter = useCallback((): void => {
    onActive(index)
  }, [index, onActive])

  /** Выбирает вариант кликом. */
  const handleClick = useCallback((): void => {
    onSelect(option)
  }, [onSelect, option])

  return (
    <AutocompleteOptionItemStyled
      aria-selected={selected}
      data-active={active}
      id={id}
      onClick={handleClick}
      onMouseDown={handleMouseDown}
      onMouseEnter={handleMouseEnter}
      role="option"
    >
      <AutocompleteOptionItemLabelStyled>
        {option.label}
      </AutocompleteOptionItemLabelStyled>
      {option.description === undefined ? null : (
        <AutocompleteOptionItemDescriptionStyled>
          {option.description}
        </AutocompleteOptionItemDescriptionStyled>
      )}
    </AutocompleteOptionItemStyled>
  )
}
