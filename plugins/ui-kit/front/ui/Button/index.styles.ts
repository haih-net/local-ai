import { styled } from '@linaria/react'

/** Отображает необязательную иконку внутри кнопки. */
export const ButtonIconStyled = styled.span`
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;

  & > svg {
    width: 1rem;
    height: 1rem;
  }
`

/** Формирует корневой контейнер кнопки и её визуальные состояния. */
export const ButtonStyled = styled.button`
  display: inline-flex;
  min-height: 2.25rem;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.45rem 0.9rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  box-shadow: var(--local-ai-shadow-control);
  color: var(--local-ai-color-text);
  font: 600 0.875rem/1.2 var(--local-ai-font-sans);
  cursor: pointer;
  transition:
    background-color 120ms ease,
    border-color 120ms ease,
    box-shadow 120ms ease,
    transform 120ms ease;

  &:hover:not(:disabled) {
    background: var(--local-ai-color-surface-hover);
  }

  &:active:not(:disabled) {
    transform: translateY(1px);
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

  &[data-variant='primary'] {
    border-color: transparent;
    background: var(--local-ai-color-accent);
    color: var(--local-ai-color-accent-text);
  }

  &[data-variant='primary']:hover:not(:disabled) {
    background: var(--local-ai-color-accent-hover);
  }

  &[data-variant='ghost'] {
    border-color: transparent;
    background: transparent;
    box-shadow: none;
  }

  &[data-variant='ghost']:hover:not(:disabled) {
    background: var(--local-ai-color-surface-hover);
  }

  &[data-variant='danger'] {
    border-color: transparent;
    background: var(--local-ai-color-danger);
    color: var(--local-ai-color-accent-text);
  }

  &[data-variant='danger']:hover:not(:disabled) {
    background: var(--local-ai-color-danger-hover);
  }

  &[data-size='small'] {
    min-height: 1.9rem;
    padding: 0.3rem 0.65rem;
    font-size: 0.8rem;
  }

  &[data-size='large'] {
    min-height: 2.75rem;
    padding: 0.65rem 1.2rem;
    font-size: 1rem;
  }

  &[data-round='true'] {
    width: 2.25rem;
    height: 2.25rem;
    min-height: 0;
    padding: 0;
    border-radius: 50%;
  }

  &[data-round='true'][data-size='small'] {
    width: 1.9rem;
    height: 1.9rem;
    padding: 0;
  }

  &[data-round='true'][data-size='large'] {
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
  }

  &[data-round='true'] > span > svg {
    width: 1.15rem;
    height: 1.15rem;
  }
`
