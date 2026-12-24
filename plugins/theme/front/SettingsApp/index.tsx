import { Monitor, Moon, Sun } from 'lucide-react'
import type React from 'react'
import { useRadioGroup } from 'react-aria'
import { useRadioGroupState } from 'react-stately'

import { useTheme } from '../useTheme'
import { isThemePreference } from '../ThemeProvider/theme'

import {
  SettingsAppDescriptionStyled,
  SettingsAppPageTitleStyled,
  SettingsAppSectionStyled,
  SettingsAppSectionTitleStyled,
  SettingsAppStatusStyled,
  SettingsAppStyled,
  SettingsAppThemeOptionsStyled,
} from './index.styles'
import type { ThemeOptionDefinition } from './interfaces'
import { SettingsThemeOption } from './ThemeOption'

/** Описания всех вариантов выбора темы. */
const themeOptions: ReadonlyArray<ThemeOptionDefinition> = [
  {
    value: 'system',
    label: 'Системная',
    description: 'Следовать настройке устройства',
    icon: Monitor,
  },
  {
    value: 'light',
    label: 'Светлая',
    description: 'Светлые поверхности и тёмный текст',
    icon: Sun,
  },
  {
    value: 'dark',
    label: 'Тёмная',
    description: 'Тёмные поверхности и светлый текст',
    icon: Moon,
  },
]

/** Отображает настройки оформления и применяет выбранную тему. */
export const SettingsApp: React.FC = () => {
  const { preference, resolvedTheme, setPreference, systemColorScheme } =
    useTheme()

  const state = useRadioGroupState({
    label: 'Тема оформления',
    value: preference,
    onChange: (value) => {
      if (isThemePreference(value)) {
        setPreference(value)
      }
    },
  })

  const { descriptionProps, labelProps, radioGroupProps } = useRadioGroup(
    {
      label: 'Тема оформления',
      description:
        'Выберите оформление интерфейса. Фон рабочего стола остаётся неизменным.',
    },
    state,
  )

  const systemThemeLabel = systemColorScheme === 'dark' ? 'тёмную' : 'светлую'

  return (
    <SettingsAppStyled>
      <SettingsAppPageTitleStyled>Настройки</SettingsAppPageTitleStyled>
      <SettingsAppSectionStyled>
        <SettingsAppSectionTitleStyled {...labelProps}>
          Тема оформления
        </SettingsAppSectionTitleStyled>
        <SettingsAppDescriptionStyled {...descriptionProps}>
          Выберите оформление интерфейса. Фон рабочего стола остаётся
          неизменным.
        </SettingsAppDescriptionStyled>
        <SettingsAppThemeOptionsStyled {...radioGroupProps}>
          {themeOptions.map((option) => (
            <SettingsThemeOption
              key={option.value}
              option={option}
              state={state}
            />
          ))}
        </SettingsAppThemeOptionsStyled>
      </SettingsAppSectionStyled>
      <SettingsAppStatusStyled aria-live="polite">
        {preference === 'system'
          ? `Системная настройка сейчас использует ${systemThemeLabel} тему.`
          : `Активна ${resolvedTheme.label.toLowerCase()} тема.`}
      </SettingsAppStatusStyled>
    </SettingsAppStyled>
  )
}
