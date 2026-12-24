import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'

/** Координаты левого верхнего угла окна на рабочем столе. */
export interface WindowPosition {
  x: number
  y: number
}

/** Размеры окна в пикселях. */
export interface WindowSize {
  height: number
  width: number
}

/** Свойства компонента Window, определяющие его содержимое и поведение. */
export interface WindowProps {
  active?: boolean
  children: ReactNode
  icon?: ReactNode
  maximized?: boolean
  minimized?: boolean
  onActivate?: () => void
  onClose?: () => void
  onMaximize?: () => void
  onMinimize?: () => void
  onMove?: (position: WindowPosition) => void
  onResize?: (size: WindowSize) => void
  position?: WindowPosition
  size?: WindowSize
  title: string
  zIndex?: number
}

/** Направление, за которое пользователь изменяет размер окна. */
export type ResizeDirection = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw'

/** Параметры хука перетаскивания окна. */
export interface UseWindowDragOptions {
  disabled: boolean
  onMove?: (position: WindowPosition) => void
  position: WindowPosition
}

/** Свойства области заголовка, которая запускает перетаскивание окна. */
export interface WindowDragAria {
  dragAreaProps: {
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void
    onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void
  }
}

/** Параметры хука изменения размера окна. */
export interface UseWindowResizeOptions {
  disabled: boolean
  onMove?: (position: WindowPosition) => void
  onResize?: (size: WindowSize) => void
  position: WindowPosition
  rootRef: { current: HTMLElement | null }
  size?: WindowSize
}

/** Свойства маркера, который запускает изменение размера окна. */
export interface WindowResizeHandleProps {
  onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void
}
