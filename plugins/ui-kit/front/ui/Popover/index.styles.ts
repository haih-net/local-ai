import { styled } from '@linaria/react'

/** Отображает содержимое всплывающей панели поверх интерфейса. */
export const PopoverPanelStyled = styled.div`
  position: absolute;
  top: calc(100% + 0.3rem);
  z-index: 20;
  display: grid;
  width: max-content;
  max-width: min(22rem, calc(100vw - 2rem));
  gap: 0.45rem;
  padding: 0.7rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface);
  box-shadow: var(--local-ai-shadow-window);
  color: var(--local-ai-color-text);
  font: 400 0.78rem/1.45 var(--local-ai-font-sans);
  text-align: left;

  &[data-placement='bottom-start'] {
    left: 0;
  }

  &[data-placement='bottom-end'] {
    right: 0;
  }
`

/** Формирует компактную кнопку-триггер всплывающей панели. */
export const PopoverTriggerStyled = styled.button`
  display: inline-flex;
  width: 1.6rem;
  height: 1.6rem;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--local-ai-radius-small);
  background: transparent;
  color: var(--local-ai-color-text-muted);
  cursor: pointer;

  & > svg {
    width: 0.95rem;
    height: 0.95rem;
  }

  &:hover:not(:disabled),
  &:focus-visible {
    background: var(--local-ai-color-surface-hover);
    color: var(--local-ai-color-text);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
`

/** Размещает кнопку-триггер и всплывающую панель в одном контейнере. */
export const PopoverStyled = styled.div`
  position: relative;
  display: inline-flex;
  align-items: center;
`
