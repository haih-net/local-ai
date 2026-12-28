import { styled } from '@linaria/react'

/** Оформляет кнопку вкладки и её выбранное состояние. */
export const TabsTabStyled = styled.button`
  position: relative;
  padding: 0.4rem 0.7rem;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--local-ai-color-text-muted);
  font: 500 0.8rem/1.2 var(--local-ai-font-sans);
  cursor: pointer;

  &[aria-selected='true'] {
    border-bottom-color: var(--local-ai-color-accent);
    color: var(--local-ai-color-text);
  }

  &:hover {
    color: var(--local-ai-color-text);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: -2px;
  }
`

/** Располагает кнопки вкладок в строку с разделителем. */
export const TabsListStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.15rem;
  border-bottom: 1px solid var(--local-ai-color-border);
`

/** Прокручивает содержимое выбранной вкладки. */
export const TabsPanelStyled = styled.div`
  min-height: 0;
  flex: 1;
  overflow: auto;
`

/** Формирует корневой контейнер вкладок: список сверху, содержимое снизу. */
export const TabsStyled = styled.div`
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
`
