import { styled } from '@linaria/react'

/** Формирует заголовок списка агентов. */
export const AgentsAppAgentListHeaderStyled = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
`

/** Отображает заголовок раздела списка. */
export const AgentsAppAgentListTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.92rem;
`

/** Формирует список карточек агентов. */
export const AgentsAppAgentListItemsStyled = styled.ul`
  display: grid;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  list-style: none;
`

/** Показывает пустой список агентов. */
export const AgentsAppAgentListEmptyStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.8rem;
  line-height: 1.4;
`

/** Формирует левую колонку со списком агентов со своей прокруткой. */
export const AgentsAppAgentListStyled = styled.section`
  display: grid;
  align-content: start;
  gap: 0.6rem;
  padding: 0.75rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface-muted);

  @media (min-width: 48em) {
    min-height: 0;
    overflow-y: auto;
  }
`
