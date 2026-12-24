import type React from 'react'

import {
  TaskbarRunningStyled,
  TaskbarStartStyled,
  TaskbarStyled,
  TaskbarTrailingStyled,
} from './index.styles'
import type { TaskbarProps } from './interfaces'

/** Размещает кнопку «Пуск», запущенные приложения и дополнительную область панели задач. */
export const Taskbar: React.FC<TaskbarProps> = ({
  children,
  start,
  trailing,
}) => (
  <TaskbarStyled aria-label="Панель задач">
    <TaskbarStartStyled>{start}</TaskbarStartStyled>
    <TaskbarRunningStyled>{children}</TaskbarRunningStyled>
    <TaskbarTrailingStyled>{trailing}</TaskbarTrailingStyled>
  </TaskbarStyled>
)
