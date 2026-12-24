import type { LucideIcon } from 'lucide-react'

import type { ThemePreference } from '../ThemeProvider/interfaces'

/** Описание одного варианта выбора темы в настройках. */
export interface ThemeOptionDefinition {
  description: string
  icon: LucideIcon
  label: string
  value: ThemePreference
}
