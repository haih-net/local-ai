import { styled } from '@linaria/react'

/** Размещает стек уведомлений ядра над рабочим столом и панелью задач. */
export const PluginNotificationsStyled = styled.div`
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
