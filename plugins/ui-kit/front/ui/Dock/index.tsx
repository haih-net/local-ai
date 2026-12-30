import type React from 'react'

import { DockStyled } from './index.styles'
import type { DockProps } from './interfaces'

/** Отображает вертикальный док с кнопками приложений слева. */
export const Dock: React.FC<DockProps> = ({ children, label = 'Док' }) => (
  <DockStyled aria-label={label}>{children}</DockStyled>
)
