import { styled } from '@linaria/react'

/** Формирует квадратную кнопку приложения в доке и её индикаторы состояния. */
export const DockButtonStyled = styled.button`
  position: relative;
  display: inline-flex;
  width: 2.9rem;
  height: 2.9rem;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--local-ai-radius-medium);
  background: transparent;
  color: var(--local-ai-color-taskbar-text);
  cursor: pointer;
  transition: background-color 120ms ease;

  &:hover {
    background: var(--local-ai-color-taskbar-hover);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 55%, white);
    outline-offset: -3px;
  }

  &[data-active='true'] {
    background: var(--local-ai-color-taskbar-active);
  }

  & > svg {
    width: 1.35rem;
    height: 1.35rem;
  }

  &::after {
    position: absolute;
    bottom: 0.16rem;
    left: 50%;
    width: 0.28rem;
    height: 0.28rem;
    border-radius: 99px;
    background: transparent;
    content: '';
    transform: translateX(-50%);
  }

  &[data-running='true']::after {
    background: color-mix(in srgb, var(--local-ai-color-accent) 65%, white);
  }

  &[data-active='true']::after {
    width: 1rem;
  }
`
