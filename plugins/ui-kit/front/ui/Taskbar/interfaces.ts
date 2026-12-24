import type { ReactNode } from 'react'

/** Свойства панели задач и трёх её областей. */
export interface TaskbarProps {
  children?: ReactNode
  start?: ReactNode
  trailing?: ReactNode
}
