import { styled } from '@linaria/react'

/** Отображает текст уведомления с переносом длинных строк. */
export const SnackbarMessageStyled = styled.div`
  min-width: 0;
  overflow-wrap: anywhere;
`

/** Формирует карточку снекбара с цветом статуса слева. */
export const SnackbarStyled = styled.div`
  display: grid;
  max-width: min(28rem, calc(100vw - 2rem));
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.65rem;
  padding: 0.6rem 0.65rem 0.6rem 0.9rem;
  border: 1px solid var(--local-ai-color-border);
  border-left: 3px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-panel);
  box-shadow: var(--local-ai-shadow-panel);
  color: var(--local-ai-color-text);
  font: 0.85rem/1.45 var(--local-ai-font-sans);

  &[data-variant='success'] {
    border-left-color: var(--local-ai-color-accent);
  }

  &[data-variant='error'],
  &[data-variant='warning'] {
    border-left-color: var(--local-ai-color-danger);
  }
`
