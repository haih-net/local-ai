import type { PointerEvent as ReactPointerEvent } from 'react'
import { useRef } from 'react'

import type { UseWindowDragOptions, WindowDragAria } from '../interfaces'

/** Состояние активного перетаскивания окна. */
interface DragState {
  originX: number
  originY: number
  pointerId: number
  startX: number
  startY: number
}

/** Управляет перетаскиванием окна и возвращает свойства его области заголовка. */
export const useWindowDrag = ({
  disabled,
  onMove,
  position,
}: UseWindowDragOptions): WindowDragAria => {
  const dragState = useRef<DragState | null>(null)

  /** Запоминает исходную позицию окна при начале перетаскивания. */
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!onMove || event.button !== 0 || disabled) {
      return
    }

    dragState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: position.x,
      originY: position.y,
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  /** Передаёт новую позицию окна по смещению указателя. */
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const drag = dragState.current

    if (!drag || drag.pointerId !== event.pointerId || !onMove) {
      return
    }

    onMove({
      x: drag.originX + event.clientX - drag.startX,
      y: drag.originY + event.clientY - drag.startY,
    })
  }

  /** Завершает перетаскивание и освобождает захват указателя. */
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (dragState.current?.pointerId === event.pointerId) {
      dragState.current = null
      event.currentTarget.releasePointerCapture?.(event.pointerId)
    }
  }

  return {
    dragAreaProps: { onPointerDown, onPointerMove, onPointerUp },
  }
}
