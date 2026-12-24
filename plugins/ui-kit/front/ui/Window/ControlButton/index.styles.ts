import { styled } from '@linaria/react'

/** Кнопка управления состоянием окна в его заголовке. */
export const WindowControlButtonStyled = styled.button`
  display: inline-flex;
  width: 2.2rem;
  align-items: center;
  justify-content: center;
  border: 0;
  background: transparent;
  color: var(--local-ai-color-text-muted);
  cursor: pointer;
  transition:
    background-color 120ms ease,
    color 120ms ease;

  &:hover {
    background: var(--local-ai-color-surface-hover);
    color: var(--local-ai-color-text);
  }

  &:focus-visible {
    position: relative;
    z-index: 1;
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 44%, transparent);
    outline-offset: -3px;
  }

  &[data-action='close']:hover {
    background: var(--local-ai-color-danger);
    color: var(--local-ai-color-accent-text);
  }

  & > svg {
    width: 0.78rem;
    height: 0.78rem;
  }
`
