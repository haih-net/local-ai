import { styled } from '@linaria/react'

/** Отображает дату в системных часах на широких экранах. */
export const SystemClockDateStyled = styled.span`
  display: none;
  color: var(--local-ai-color-taskbar-muted);
  font-size: 0.65rem;
  line-height: 1.2;

  @media (min-width: 36em) {
    display: inline;
  }
`

/** Отображает текущее время в системных часах. */
export const SystemClockTimeStyled = styled.span`
  font-size: 0.78rem;
  font-weight: 650;
  line-height: 1.2;
`

/** Формирует корневой контейнер системных часов. */
export const SystemClockStyled = styled.div`
  display: grid;
  min-width: 3.5rem;
  gap: 0.05rem;
  text-align: right;
`
