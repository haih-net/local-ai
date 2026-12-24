import type React from 'react'
import { useRef } from 'react'
import { useRadio, VisuallyHidden } from 'react-aria'
import type { useRadioGroupState } from 'react-stately'

import type { ThemeOptionDefinition } from '../interfaces'
import {
  SettingsThemeOptionCaptionStyled,
  SettingsThemeOptionIconStyled,
  SettingsThemeOptionNameStyled,
  SettingsThemeOptionRadioIndicatorStyled,
  SettingsThemeOptionStyled,
  SettingsThemeOptionTextStyled,
} from './index.styles'

interface SettingsThemeOptionProps {
  option: ThemeOptionDefinition
  state: ReturnType<typeof useRadioGroupState>
}

/** Отображает доступный вариант выбора темы в настройках. */
export const SettingsThemeOption: React.FC<SettingsThemeOptionProps> = ({
  option,
  state,
}) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const { inputProps, isSelected, labelProps } = useRadio(
    { value: option.value, children: option.label },
    state,
    inputRef,
  )

  const Icon = option.icon

  return (
    <SettingsThemeOptionStyled {...labelProps} data-selected={isSelected}>
      <VisuallyHidden>
        <input {...inputProps} ref={inputRef} />
      </VisuallyHidden>
      <SettingsThemeOptionIconStyled aria-hidden="true">
        <Icon />
      </SettingsThemeOptionIconStyled>
      <SettingsThemeOptionTextStyled>
        <SettingsThemeOptionNameStyled>
          {option.label}
        </SettingsThemeOptionNameStyled>
        <SettingsThemeOptionCaptionStyled>
          {option.description}
        </SettingsThemeOptionCaptionStyled>
      </SettingsThemeOptionTextStyled>
      <SettingsThemeOptionRadioIndicatorStyled
        aria-hidden="true"
        data-selected={isSelected}
      />
    </SettingsThemeOptionStyled>
  )
}
