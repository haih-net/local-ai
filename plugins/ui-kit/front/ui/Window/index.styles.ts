import { styled } from '@linaria/react'

/** Отображает значок приложения перед заголовком окна. */
export const WindowAppIconStyled = styled.span`
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  color: var(--local-ai-color-accent);

  & > svg {
    width: 0.85rem;
    height: 0.85rem;
  }
`

/** Отображает заголовок окна в области перетаскивания. */
export const WindowTitleStyled = styled.span`
  overflow: hidden;
  color: var(--local-ai-color-text);
  font-size: 0.82rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
`

/** Формирует область заголовка, запускающую перетаскивание и разворачивание окна. */
export const WindowDragAreaStyled = styled.div`
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 0.45rem;
  padding: 0.3rem 0.65rem;
  cursor: default;

  &[data-draggable='true'] {
    cursor: grab;
  }

  &[data-draggable='true']:active {
    cursor: grabbing;
  }
`

/** Группирует кнопки управления окном в его заголовке. */
export const WindowControlsStyled = styled.div`
  display: flex;
  flex: 0 0 auto;
`

/** Формирует верхнюю панель окна с заголовком и кнопками управления. */
export const WindowTitleBarStyled = styled.header`
  display: flex;
  min-height: 2.2rem;
  align-items: stretch;
  border-bottom: 1px solid var(--local-ai-color-border);
  background: var(--local-ai-color-surface-muted);
  user-select: none;
`

/** Ограничивает область прокрутки содержимого окна. */
export const WindowContentStyled = styled.div`
  min-height: 0;
  flex: 1;
  overflow: auto;
  background: var(--local-ai-color-surface);
`

/** Область захвата для изменения размера окна с соответствующего края или угла. */
export const WindowResizeHandleStyled = styled.div`
  position: absolute;
  z-index: 2;
  touch-action: none;
  user-select: none;

  &[data-resize-direction='n'],
  &[data-resize-direction='s'] {
    right: 0.65rem;
    left: 0.65rem;
    height: 0.45rem;
    cursor: ns-resize;
  }

  &[data-resize-direction='n'] {
    top: 0;
  }

  &[data-resize-direction='s'] {
    bottom: 0;
  }

  &[data-resize-direction='e'],
  &[data-resize-direction='w'] {
    top: 0.65rem;
    bottom: 0.65rem;
    width: 0.45rem;
    cursor: ew-resize;
  }

  &[data-resize-direction='e'] {
    right: 0;
  }

  &[data-resize-direction='w'] {
    left: 0;
  }

  &[data-resize-direction='ne'],
  &[data-resize-direction='nw'],
  &[data-resize-direction='se'],
  &[data-resize-direction='sw'] {
    width: 0.65rem;
    height: 0.65rem;
  }

  &[data-resize-direction='ne'],
  &[data-resize-direction='sw'] {
    cursor: nesw-resize;
  }

  &[data-resize-direction='nw'],
  &[data-resize-direction='se'] {
    cursor: nwse-resize;
  }

  &[data-resize-direction='ne'] {
    top: 0;
    right: 0;
  }

  &[data-resize-direction='nw'] {
    top: 0;
    left: 0;
  }

  &[data-resize-direction='se'] {
    right: 0;
    bottom: 0;
  }

  &[data-resize-direction='se']::after {
    position: absolute;
    right: 0.14rem;
    bottom: 0.14rem;
    width: 0.58rem;
    height: 0.58rem;
    background: repeating-linear-gradient(
      135deg,
      var(--local-ai-color-text-muted) 0 1px,
      transparent 1px 4px
    );
    clip-path: polygon(100% 0, 100% 100%, 0 100%);
    content: '';
    opacity: 0.7;
  }

  &[data-resize-direction='sw'] {
    bottom: 0;
    left: 0;
  }

  @media (max-width: 59.99em) {
    display: none;
  }
`

/** Формирует корневой контейнер окна с размещением, рамкой и состояниями отображения. */
export const WindowStyled = styled.section`
  position: absolute;
  inset: 0.5rem;
  z-index: var(--local-ai-window-z, 10);
  display: flex;
  width: auto;
  height: auto;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface);
  box-shadow: var(--local-ai-shadow-window);
  outline: none;

  &[data-active='true'] {
    border-color: color-mix(
      in srgb,
      var(--local-ai-color-accent) 45%,
      var(--local-ai-color-border)
    );
  }

  &[data-maximized='true'] {
    inset: 0.5rem;
    width: auto;
    height: auto;
  }

  @media (min-width: 48em) {
    inset: 0.75rem;

    &[data-maximized='true'] {
      inset: 0.75rem;
    }
  }

  @media (min-width: 60em) {
    top: var(--local-ai-window-y, 2rem);
    right: auto;
    bottom: auto;
    left: var(--local-ai-window-x, 2rem);
    width: var(--local-ai-window-width, min(46rem, calc(100% - 4rem)));
    height: var(--local-ai-window-height, min(32rem, calc(100% - 4rem)));
    min-width: min(20rem, calc(100% - 1rem));
    min-height: 14rem;
    max-width: calc(100% - var(--local-ai-window-x, 2rem) - 0.75rem);
    max-height: calc(100% - var(--local-ai-window-y, 2rem) - 0.75rem);
    border-radius: var(--local-ai-radius-large);

    &[data-maximized='true'] {
      inset: 0.75rem;
      width: auto !important;
      height: auto !important;
      max-width: none;
      max-height: none;
    }
  }

  @media (max-width: 59.99em) {
    width: auto !important;
    height: auto !important;
  }
`
