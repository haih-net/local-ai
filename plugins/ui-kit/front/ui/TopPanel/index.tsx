import type React from 'react'

import {
  TopPanelContentStyled,
  TopPanelStartStyled,
  TopPanelStyled,
  TopPanelTrailingStyled,
} from './index.styles'
import type { TopPanelProps } from './interfaces'

/** Отображает верхнюю системную панель с кнопкой «Пуск», содержимым и правым блоком. */
export const TopPanel: React.FC<TopPanelProps> = ({
  children,
  label = 'Системная панель',
  start,
  trailing,
}) => (
  <TopPanelStyled aria-label={label}>
    <TopPanelStartStyled>{start}</TopPanelStartStyled>
    <TopPanelContentStyled>{children}</TopPanelContentStyled>
    <TopPanelTrailingStyled>{trailing}</TopPanelTrailingStyled>
  </TopPanelStyled>
)
