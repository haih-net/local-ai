import { styled } from '@linaria/react'

/** Размещает стек уведомлений поверх интерфейса в правом нижнем углу. */
export const SnackbarProviderStyled = styled.div`
  position: fixed;
  right: 1rem;
  bottom: 3.75rem;
  z-index: 10000;
  display: grid;
  justify-items: end;
  gap: 0.5rem;
  pointer-events: none;

  & > * {
    pointer-events: auto;
  }
`
