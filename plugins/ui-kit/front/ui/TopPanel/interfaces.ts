import type { ReactNode } from 'react'

/** Свойства верхней системной панели рабочего стола. */
export interface TopPanelProps {
  /** Основная область панели между началом и правым блоком. */
  children?: ReactNode
  /** Левая область панели с кнопкой «Пуск». */
  start?: ReactNode
  /** Правая область панели с часами и системными индикаторами. */
  trailing?: ReactNode
  /** Доступное имя области панели для экранных дикторов. */
  label?: string
}
