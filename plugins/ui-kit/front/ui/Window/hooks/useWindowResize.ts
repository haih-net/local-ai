import type { PointerEvent as ReactPointerEvent } from 'react'
import { useRef } from 'react'

import type {
  ResizeDirection,
  UseWindowResizeOptions,
  WindowPosition,
  WindowResizeHandleProps,
  WindowSize,
} from '../interfaces'

/** Полный список направлений изменения размера окна. */
export const RESIZE_DIRECTIONS: readonly ResizeDirection[] = [
  'n',
  'ne',
  'e',
  'se',
  's',
  'sw',
  'w',
  'nw',
] as const

/** Состояние активного изменения размера окна. */
interface ResizeState {
  bounds: WindowBounds
  direction: ResizeDirection
  pointerId: number
  startX: number
  startY: number
  stage: WindowSize
  /** Последняя геометрия жеста; её фиксируем в состоянии окна при отпускании. */
  next: WindowBounds | null
}

/** Исходные границы окна перед началом изменения размера. */
interface WindowBounds {
  position: WindowPosition
  size: WindowSize
}

const ROOT_FONT_SIZE = 16
const MIN_WIDTH = 20 * ROOT_FONT_SIZE
const MIN_HEIGHT = 14 * ROOT_FONT_SIZE
const STAGE_GAP = 0.75 * ROOT_FONT_SIZE
const STAGE_EDGE_GAP = ROOT_FONT_SIZE

/** Ограничивает значение заданным диапазоном. */
const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

/** Проверяет, что значение является поддерживаемым направлением изменения размера. */
const isResizeDirection = (
  value: string | undefined,
): value is ResizeDirection =>
  RESIZE_DIRECTIONS.includes(value as ResizeDirection)

/** Управляет изменением размера окна и возвращает свойства его маркеров. */
export const useWindowResize = ({
  disabled,
  onMove,
  onResize,
  position,
  preview,
  rootRef,
  size,
}: UseWindowResizeOptions): { resizeHandleProps: WindowResizeHandleProps } => {
  const resizeState = useRef<ResizeState | null>(null)

  /** Запоминает границы окна и захватывает указатель в начале изменения размера. */
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const direction = event.currentTarget.dataset.resizeDirection

    if (
      event.button !== 0 ||
      disabled ||
      !onResize ||
      !isResizeDirection(direction) ||
      resizeState.current
    ) {
      return
    }

    if (!onMove && (direction.includes('w') || direction.includes('n'))) {
      return
    }

    const root = rootRef.current

    if (!root) {
      return
    }

    const rootRect = root.getBoundingClientRect()
    const stageRect = root.parentElement?.getBoundingClientRect()

    resizeState.current = {
      bounds: {
        position,
        size: size ?? { height: rootRect.height, width: rootRect.width },
      },
      direction,
      pointerId: event.pointerId,
      stage: {
        height: stageRect?.height ?? 0,
        width: stageRect?.width ?? 0,
      },
      startX: event.clientX,
      startY: event.clientY,
      next: null,
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
    event.preventDefault()
  }

  /** Пересчитывает размер и позицию окна по смещению указателя. */
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const resize = resizeState.current

    if (!resize || resize.pointerId !== event.pointerId || !onResize) {
      return
    }

    const deltaX = event.clientX - resize.startX
    const deltaY = event.clientY - resize.startY
    const { position: startPosition, size: startSize } = resize.bounds
    const hasWest = resize.direction.includes('w')
    const hasEast = resize.direction.includes('e')
    const hasNorth = resize.direction.includes('n')
    const hasSouth = resize.direction.includes('s')
    const minWidth =
      resize.stage.width > 0
        ? Math.min(MIN_WIDTH, resize.stage.width - STAGE_EDGE_GAP)
        : MIN_WIDTH

    const minHeight = MIN_HEIGHT

    let nextWidth = startSize.width
    let nextHeight = startSize.height
    let nextX = startPosition.x
    let nextY = startPosition.y

    if (hasEast) {
      const maxWidth =
        resize.stage.width > 0
          ? Math.max(minWidth, resize.stage.width - STAGE_GAP - startPosition.x)
          : Number.POSITIVE_INFINITY

      nextWidth = clamp(startSize.width + deltaX, minWidth, maxWidth)
    } else if (hasWest) {
      const right = startPosition.x + startSize.width
      const maxWidth = Math.max(minWidth, right)

      nextWidth = clamp(startSize.width - deltaX, minWidth, maxWidth)
      nextX = right - nextWidth
    }

    if (hasSouth) {
      const maxHeight =
        resize.stage.height > 0
          ? Math.max(
              minHeight,
              resize.stage.height - STAGE_GAP - startPosition.y,
            )
          : Number.POSITIVE_INFINITY

      nextHeight = clamp(startSize.height + deltaY, minHeight, maxHeight)
    } else if (hasNorth) {
      const bottom = startPosition.y + startSize.height
      const maxHeight = Math.max(minHeight, bottom)

      nextHeight = clamp(startSize.height - deltaY, minHeight, maxHeight)
      nextY = bottom - nextHeight
    }

    const nextSize = {
      height: Math.round(nextHeight),
      width: Math.round(nextWidth),
    }

    const nextPosition = { x: Math.round(nextX), y: Math.round(nextY) }

    resize.next = { position: nextPosition, size: nextSize }
    preview?.show({ position: nextPosition, size: nextSize })
    event.preventDefault()
  }

  /** Завершает изменение размера: фиксирует геометрию в состоянии окна. */
  const finishResize = (
    event: ReactPointerEvent<HTMLDivElement>,
    commit: boolean,
  ): void => {
    const resize = resizeState.current

    if (resize?.pointerId !== event.pointerId) {
      return
    }

    resizeState.current = null
    event.currentTarget.releasePointerCapture?.(event.pointerId)

    const next = resize.next

    if (commit && next !== null) {
      if (
        next.size.width !== size?.width ||
        next.size.height !== size?.height
      ) {
        onResize?.(next.size)
      }

      if (
        onMove &&
        (next.position.x !== position.x || next.position.y !== position.y)
      ) {
        onMove(next.position)
      }
    }

    preview?.restore()
  }

  return {
    resizeHandleProps: {
      onPointerCancel: (event) => finishResize(event, false),
      onPointerDown,
      onPointerMove,
      onPointerUp: (event) => finishResize(event, true),
    },
  }
}
