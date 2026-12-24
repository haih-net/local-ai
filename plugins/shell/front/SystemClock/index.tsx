import type React from 'react'

import { useCurrentTime } from './hooks/useCurrentTime'
import {
  SystemClockDateStyled,
  SystemClockStyled,
  SystemClockTimeStyled,
} from './index.styles'

/** Форматирует время для отображения в системных часах. */
const formatTime = (date: Date): string =>
  date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

/** Форматирует дату для отображения под временем. */
const formatDate = (date: Date): string =>
  date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })

/** Отображает текущее время и дату в панели задач. */
export const SystemClock: React.FC = () => {
  const now = useCurrentTime()

  const time = formatTime(now)
  const date = formatDate(now)

  return (
    <SystemClockStyled aria-label={`Текущее время: ${time}, ${date}`}>
      <SystemClockTimeStyled>{time}</SystemClockTimeStyled>
      <SystemClockDateStyled>{date}</SystemClockDateStyled>
    </SystemClockStyled>
  )
}
