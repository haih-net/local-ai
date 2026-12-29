import { styled } from '@linaria/react'

/** Отображает заголовок приложения управления агентами. */
export const AgentsAppTitleStyled = styled.h2`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: clamp(1.2rem, 2.8vw, 1.55rem);
  line-height: 1.15;
`

/** Отображает пояснение к приложению управления агентами. */
export const AgentsAppDescriptionStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.82rem;
  line-height: 1.45;
`

/** Формирует шапку приложения управления агентами. */
export const AgentsAppHeaderStyled = styled.header`
  display: grid;
  gap: 0.25rem;
`

/** Формирует основную область списка и деталей агента: колонки прокручиваются независимо. */
export const AgentsAppBodyStyled = styled.div`
  display: grid;
  min-height: 0;
  flex: 1;
  gap: 1rem;
  overflow-y: auto;

  @media (min-width: 48em) {
    grid-template-columns: minmax(13rem, 17rem) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    overflow: hidden;
  }
`

/** Формирует прокручиваемую правую панель выбранного агента или формы. */
export const AgentsAppMainStyled = styled.div`
  display: grid;
  min-width: 0;
  align-content: start;
  gap: 0.85rem;

  @media (min-width: 48em) {
    min-height: 0;
    overflow-y: auto;
  }
`

/** Показывает ошибку операции со списком агентов. */
export const AgentsAppErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.82rem;
`

/** Показывает служебное состояние загрузки или пустого выбора. */
export const AgentsAppStatusStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.84rem;
`

/** Группирует быстрые действия пустого состояния агентов. */
export const AgentsAppEmptyActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`

/** Формирует корневой контейнер приложения управления агентами. */
export const AgentsAppStyled = styled.div`
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  gap: 0.85rem;
  overflow: hidden;
  padding: clamp(0.9rem, 3vw, 1.5rem);
  background: var(--local-ai-color-surface);
`
