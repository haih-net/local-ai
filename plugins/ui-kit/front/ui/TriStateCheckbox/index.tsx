import { Check } from 'lucide-react'
import type React from 'react'
import { useCallback, useRef } from 'react'
import { useCheckbox } from 'react-aria'
import { useToggleState } from 'react-stately'

import type { TriStateCheckboxProps } from './interfaces'
import { effectiveTriStateValue, nextTriStateValue } from './model'
import {
  TriStateCheckboxControlStyled,
  TriStateCheckboxInputStyled,
  TriStateCheckboxLabelStyled,
  TriStateCheckboxMarkStyled,
  TriStateCheckboxStyled,
} from './index.styles'

/**
 * Отображает флажок с тремя состояниями: «не выбрано» (действует значение
 * по умолчанию, показано приглушённо), явно включено и явно выключено.
 */
export const TriStateCheckbox: React.FC<TriStateCheckboxProps> = ({
  children,
  describedBy,
  defaultValue,
  id,
  isDisabled = false,
  onChange,
  value,
}) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const isDefault = value === undefined
  const isChecked = effectiveTriStateValue(value, defaultValue)

  /** Переводит флажок в следующее состояние по кругу. */
  const handleToggle = useCallback((): void => {
    onChange(nextTriStateValue(value, defaultValue))
  }, [defaultValue, onChange, value])

  const state = useToggleState({
    isDisabled,
    isSelected: isChecked,
    onChange: handleToggle,
  })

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
    <TriStateCheckboxStyled data-disabled={isDisabled}>
      <TriStateCheckboxControlStyled
        data-checked={isChecked}
        data-default={isDefault}
      >
        <TriStateCheckboxInputStyled {...inputProps} ref={inputRef} />
        {isChecked ? (
          <TriStateCheckboxMarkStyled aria-hidden="true">
            <Check aria-hidden="true" />
          </TriStateCheckboxMarkStyled>
        ) : null}
      </TriStateCheckboxControlStyled>
      <TriStateCheckboxLabelStyled>{children}</TriStateCheckboxLabelStyled>
    </TriStateCheckboxStyled>
  )
}
