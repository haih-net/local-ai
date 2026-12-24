import { Copy, Minus, Square, X } from 'lucide-react'
import type { CSSProperties } from 'react'
import type React from 'react'
import { useRef } from 'react'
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
import type { WindowProps } from './interfaces'
import { useWindowDrag } from './hooks/useWindowDrag'
import { RESIZE_DIRECTIONS, useWindowResize } from './hooks/useWindowResize'
import { WindowControlButton } from './ControlButton'

/** Отображает окно приложения с заголовком, содержимым и необязательными действиями. */
export const Window: React.FC<WindowProps> = ({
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
  const draggable = Boolean(onMove) && !maximized
  const { dialogProps, titleProps } = useDialog({ role: 'dialog' }, dialogRef)
  const { dragAreaProps } = useWindowDrag({
    disabled: !draggable,
    onMove,
    position,
  })

  const resizable = Boolean(onResize) && !maximized
  const { resizeHandleProps } = useWindowResize({
    disabled: !resizable,
    onMove,
    onResize,
    position,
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
