import type { PointerEvent as ReactPointerEvent } from 'react'
import { useRef } from 'react'

import type {
  UseWindowDragOptions,
  WindowDragAria,
  WindowPosition,
} from '../interfaces'

/** Состояние активного перетаскивания окна. */
interface DragState {
  originX: number
  originY: number
  pointerId: number
  startX: number
  startY: number
  /** Последняя позиция жеста; её фиксируем в состоянии окна при отпускании. */
  next: WindowPosition | null
}

/**
 * Управляет перетаскиванием окна и возвращает свойства его области заголовка.
 * Во время жеста позиция пишется прямо в элемент, а в состояние окна попадает
 * один раз при отпускании указателя — иначе каждое движение мыши перерисовывает
 * оболочку и все открытые окна.
 */
export const useWindowDrag = ({
  disabled,
  onMove,
  position,
  preview,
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
      next: null,
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  /** Показывает новую позицию окна по смещению указателя без обновления состояния. */
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const drag = dragState.current

    if (!drag || drag.pointerId !== event.pointerId) {
      return
    }

    const next = {
      x: drag.originX + event.clientX - drag.startX,
      y: drag.originY + event.clientY - drag.startY,
    }

    drag.next = next
    preview?.show({ position: next })
  }

  /** Завершает перетаскивание: фиксирует позицию в состоянии и отпускает захват. */
  const finishDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
    commit: boolean,
  ): void => {
    const drag = dragState.current

    if (drag?.pointerId !== event.pointerId) {
      return
    }

    dragState.current = null
    event.currentTarget.releasePointerCapture?.(event.pointerId)

    if (commit && drag.next !== null) {
      onMove?.(drag.next)
    }

    preview?.restore()
  }

  return {
    dragAreaProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (event) => finishDrag(event, true),
      onPointerCancel: (event) => finishDrag(event, false),
    },
  }
}
