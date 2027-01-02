import { styled } from '@linaria/react'

/** Отображает заголовок окна «Треды». */
export const ThreadsAppViewTitleStyled = styled.h2`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: clamp(1.2rem, 2.8vw, 1.55rem);
  line-height: 1.15;
`

/** Отображает пояснение к окну «Треды». */
export const ThreadsAppViewDescriptionStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.82rem;
  line-height: 1.45;
`

/** Формирует шапку окна «Треды». */
export const ThreadsAppViewHeaderStyled = styled.header`
  display: grid;
  gap: 0.25rem;
`

/** Размещает поле выбора агента над кнопками сортировки. */
export const ThreadsAppViewAgentFieldStyled = styled.div`
  min-width: 0;
  flex: 1 1 14rem;
`

/** Размещает выбор агента и сортировку над списком тредов. */
export const ThreadsAppViewToolbarStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 0.75rem 1rem;
  padding: 0.65rem 0.75rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface-muted);
`

/** Показывает состояние загрузки или пустой список тредов. */
export const ThreadsAppViewStateStyled = styled.p`
  margin: 0;
  padding: 1rem 0.25rem;
  color: var(--local-ai-color-text-muted);
  font-size: 0.84rem;
  line-height: 1.45;
`

/** Показывает текст ошибки загрузки агентов или тредов. */
export const ThreadsAppViewErrorTextStyled = styled.span`
  color: var(--local-ai-color-danger);
  font-size: 0.84rem;
  line-height: 1.45;
`

/** Формирует блок ошибки загрузки с кнопкой «Повторить». */
export const ThreadsAppViewErrorStyled = styled.div`
  display: grid;
  justify-items: start;
  gap: 0.5rem;
  padding: 0.75rem 0.25rem;
`

/** Формирует список карточек тредов выбранного агента. */
export const ThreadsAppViewListStyled = styled.ul`
  display: grid;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  list-style: none;
`

/** Размещает кнопку «Показать ещё» под списком тредов. */
export const ThreadsAppViewMoreStyled = styled.div`
  display: grid;
  justify-items: start;
  padding: 0.25rem 0;
`

/** Формирует прокручиваемую основную область окна «Треды». */
export const ThreadsAppViewBodyStyled = styled.div`
  display: grid;
  min-height: 0;
  align-content: start;
  gap: 0.75rem;
  overflow-y: auto;
`

/** Формирует корневой контейнер окна «Треды». */
export const ThreadsAppViewStyled = styled.div`
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  gap: 0.85rem;
  overflow: hidden;
  padding: clamp(0.9rem, 3vw, 1.5rem);
  background: var(--local-ai-color-surface);
`
