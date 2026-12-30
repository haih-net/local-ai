import { styled } from '@linaria/react'

/** Формирует кнопку верхней панели и её состояния активности. */
export const TopPanelButtonStyled = styled.button`
  position: relative;
  display: inline-flex;
  min-width: 2rem;
  min-height: 2rem;
  align-items: center;
  justify-content: center;
  padding: 0 0.45rem;
  border: 0;
  border-radius: var(--local-ai-radius-small);
  background: transparent;
  color: var(--local-ai-color-taskbar-text);
  font: 600 0.78rem/1 var(--local-ai-font-sans);
  cursor: pointer;
  transition: background-color 120ms ease;

  &:hover {
    background: var(--local-ai-color-taskbar-hover);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 52%, white);
    outline-offset: -3px;
  }

  &[data-active='true'] {
    background: var(--local-ai-color-taskbar-active);
  }

  & > svg {
    width: 1rem;
    height: 1rem;
    flex: 0 0 auto;
  }
`
