import { styled } from '@linaria/react'

/** Формирует заголовок блока диалогов и кнопку создания нового треда. */
export const AgentsAppAgentDetailsDialogsHeaderStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
`

/** Отображает заголовок блока диалогов агента. */
export const AgentsAppAgentDetailsDialogsTitleStyled = styled.h4`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.82rem;
`

/** Показывает состояние загрузки или отсутствия диалогов. */
export const AgentsAppAgentDetailsDialogsStatusStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
  line-height: 1.4;
`

/** Показывает ошибку загрузки диалогов агента. */
export const AgentsAppAgentDetailsDialogsErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.78rem;
  line-height: 1.4;
`

/** Размещает кнопку повтора загрузки диалогов. */
export const AgentsAppAgentDetailsDialogsActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`

/** Формирует список диалогов выбранного агента. */
export const AgentsAppAgentDetailsDialogsListStyled = styled.ul`
  display: grid;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
`

/** Формирует блок диалогов в карточке выбранного агента. */
export const AgentsAppAgentDetailsDialogsStyled = styled.section`
  display: grid;
  gap: 0.5rem;
`
