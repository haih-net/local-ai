import { Copy, Minus, Square, X } from 'lucide-react'
import type { CSSProperties } from 'react'
import type React from 'react'
import { memo, useCallback, useMemo, useRef } from 'react'
import { mergeProps, useDialog } from 'react-aria'

import {
  WindowAppIconStyled,
  WindowContentStyled,
  WindowControlsStyled,
  WindowDragAreaStyled,
  WindowResizeHandleStyled,
  WindowTitleBarStyled,
  WindowTitleStyled,
  WindowStyled,
} from './index.styles'
import type {
  WindowGeometry,
  WindowGeometryPreview,
  WindowProps,
} from './interfaces'
import { useWindowDrag } from './hooks/useWindowDrag'
import { RESIZE_DIRECTIONS, useWindowResize } from './hooks/useWindowResize'
import { WindowControlButton } from './ControlButton'

/** Отображает окно приложения с заголовком, содержимым и необязательными действиями. */
const WindowView: React.FC<WindowProps> = ({
  active = false,
  children,
  icon,
  maximized = false,
  minimized = false,
  onActivate,
  onClose,
  onMaximize,
  onMinimize,
  onMove,
  onResize,
  position = { x: 32, y: 32 },
  size,
  title,
  zIndex,
}) => {
  const dialogRef = useRef<HTMLElement>(null)

  /** Пишет геометрию окна прямо в CSS-переменные элемента. */
  const writeGeometry = useCallback((geometry: WindowGeometry): void => {
    const root = dialogRef.current

    if (root === null) {
      return
    }

    root.style.setProperty('--local-ai-window-x', `${geometry.position.x}px`)
    root.style.setProperty('--local-ai-window-y', `${geometry.position.y}px`)

    if (geometry.size !== undefined) {
      root.style.setProperty(
        '--local-ai-window-width',
        `${geometry.size.width}px`,
      )
      root.style.setProperty(
        '--local-ai-window-height',
        `${geometry.size.height}px`,
      )
    }
  }, [])

  const geometryPreview = useMemo<WindowGeometryPreview>(
    () => ({
      show: writeGeometry,
      restore: () => writeGeometry({ position, size }),
    }),
    [position, size, writeGeometry],
  )

  const draggable = Boolean(onMove) && !maximized
  const { dialogProps, titleProps } = useDialog({ role: 'dialog' }, dialogRef)
  const { dragAreaProps } = useWindowDrag({
    disabled: !draggable,
    onMove,
    position,
    preview: geometryPreview,
  })

  const resizable = Boolean(onResize) && !maximized
  const { resizeHandleProps } = useWindowResize({
    disabled: !resizable,
    onMove,
    onResize,
    position,
    preview: geometryPreview,
    rootRef: dialogRef,
    size,
  })

  if (minimized) {
    return null
  }

  const windowStyle = {
    '--local-ai-window-x': `${position.x}px`,
    '--local-ai-window-y': `${position.y}px`,
    '--local-ai-window-width': size ? `${size.width}px` : undefined,
    '--local-ai-window-height': size ? `${size.height}px` : undefined,
    '--local-ai-window-z': zIndex,
  } as CSSProperties

  return (
    <WindowStyled
      {...mergeProps(dialogProps, { onPointerDown: onActivate })}
      data-active={active}
      data-maximized={maximized}
      ref={dialogRef}
      style={windowStyle}
      tabIndex={-1}
    >
      <WindowTitleBarStyled>
        <WindowDragAreaStyled
          {...dragAreaProps}
          data-draggable={draggable}
          onDoubleClick={onMaximize}
        >
          {icon ? (
            <WindowAppIconStyled aria-hidden="true">{icon}</WindowAppIconStyled>
          ) : null}
          <WindowTitleStyled {...titleProps}>{title}</WindowTitleStyled>
        </WindowDragAreaStyled>
        <WindowControlsStyled>
          {onMinimize ? (
            <WindowControlButton label="Свернуть" onPress={onMinimize}>
              <Minus aria-hidden="true" />
            </WindowControlButton>
          ) : null}
          {onMaximize ? (
            <WindowControlButton
              label={maximized ? 'Восстановить окно' : 'Развернуть'}
              onPress={onMaximize}
            >
              {maximized ? (
                <Copy aria-hidden="true" />
              ) : (
                <Square aria-hidden="true" />
              )}
            </WindowControlButton>
          ) : null}
          {onClose ? (
            <WindowControlButton
              action="close"
              label="Закрыть"
              onPress={onClose}
            >
              <X aria-hidden="true" />
            </WindowControlButton>
          ) : null}
        </WindowControlsStyled>
      </WindowTitleBarStyled>
      <WindowContentStyled>{children}</WindowContentStyled>
      {resizable
        ? RESIZE_DIRECTIONS.map((direction) => (
            <WindowResizeHandleStyled
              {...resizeHandleProps}
              aria-hidden="true"
              data-resize-direction={direction}
              key={direction}
            />
          ))
        : null}
    </WindowStyled>
  )
}

/**
 * Отображает окно приложения: заголовок, содержимое и действия над окном.
 * Геометрия жеста идёт в CSS-переменные элемента, а не в состояние, поэтому
 * перетаскивание и изменение размера не перерисовывают ни окно, ни оболочку.
 */
export const Window = memo(WindowView)

Window.displayName = 'Window'
