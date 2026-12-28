import { Check } from 'lucide-react'
import type React from 'react'
import { useRef } from 'react'
import { useCheckbox } from 'react-aria'
import { useToggleState } from 'react-stately'

import type { CheckboxProps } from './interfaces'
import {
  CheckboxControlStyled,
  CheckboxInputStyled,
  CheckboxLabelStyled,
  CheckboxMarkStyled,
  CheckboxStyled,
} from './index.styles'

/** Отображает доступный флажок с подписью и управляемым состоянием. */
export const Checkbox: React.FC<CheckboxProps> = ({
  children,
  describedBy,
  id,
  isDisabled = false,
  isSelected,
  onChange,
}) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const state = useToggleState({ isDisabled, isSelected, onChange })
  const { inputProps } = useCheckbox(
    {
      'aria-describedby': describedBy,
      id,
      isDisabled,
    },
    state,
    inputRef,
  )

  return (
    <CheckboxStyled data-disabled={isDisabled}>
      <CheckboxControlStyled data-selected={isSelected}>
        <CheckboxInputStyled {...inputProps} ref={inputRef} />
        {isSelected ? (
          <CheckboxMarkStyled aria-hidden="true">
            <Check aria-hidden="true" />
          </CheckboxMarkStyled>
        ) : null}
      </CheckboxControlStyled>
      <CheckboxLabelStyled>{children}</CheckboxLabelStyled>
    </CheckboxStyled>
  )
}
