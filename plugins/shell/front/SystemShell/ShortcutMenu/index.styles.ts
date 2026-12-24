import { styled } from '@linaria/react'

/** Закрывает меню при щелчке вне него. */
export const SystemShellShortcutMenuBackdropStyled = styled.div`
  position: fixed;
  inset: 0;
  z-index: 30;
`

/** Отображает пункт контекстного меню ярлыка. */
export const SystemShellShortcutMenuButtonStyled = styled.button`
  display: block;
  width: 100%;
  padding: 0.4rem 0.65rem;
  border: 0;
  border-radius: var(--local-ai-radius-small);
  background: transparent;
  color: var(--local-ai-color-text);
  font: 500 0.8rem/1.35 var(--local-ai-font-sans);
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--local-ai-color-surface-hover);
  }

  &[data-variant='danger'] {
    color: var(--local-ai-color-danger);
  }
`

/** Формирует контекстное меню ярлыка рабочего стола. */
export const SystemShellShortcutMenuStyled = styled.div`
  position: fixed;
  z-index: 31;
  display: grid;
  min-width: 10rem;
  gap: 0.1rem;
  padding: 0.3rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface);
  box-shadow: var(--local-ai-shadow-panel);
`
