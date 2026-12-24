import { styled } from '@linaria/react'

/** Формирует кнопку закрытия уведомления ядра. */
export const CoreSnackbarDismissButtonStyled = styled.button`
  min-height: 1.9rem;
  padding: 0.3rem 0.6rem;
  border: 0;
  border-radius: 0.35rem;
  background: transparent;
  color: #fbf7fa;
  font:
    600 0.8rem/1.2 Ubuntu,
    sans-serif;
  cursor: pointer;

  &:hover {
    background: rgba(255, 255, 255, 0.12);
  }

  &:focus-visible {
    outline: 2px solid #e95420;
    outline-offset: 2px;
  }
`

/** Отображает текст сообщения ядра с переносом длинных строк. */
export const CoreSnackbarMessageStyled = styled.div`
  overflow-wrap: anywhere;
`

/** Формирует контрастную карточку уведомления независимо от темы интерфейса. */
export const CoreSnackbarStyled = styled.div`
  display: grid;
  max-width: min(28rem, calc(100vw - 2rem));
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 0.75rem;
  padding: 0.75rem 0.75rem 0.75rem 1rem;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 0.5rem;
  background: #2b222e;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
  color: #fbf7fa;
  font:
    0.875rem/1.45 Ubuntu,
    sans-serif;
`
