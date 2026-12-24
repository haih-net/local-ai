import { styled } from '@linaria/react'

/** Отображает заголовок состояния загрузки или ошибки окна агента. */
export const MainAgentAppStateTitleStyled = styled.h2`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: clamp(1.1rem, 2.4vw, 1.3rem);
  line-height: 1.2;
`

/** Отображает пояснение состояния загрузки или ошибки окна агента. */
export const MainAgentAppStateTextStyled = styled.p`
  max-width: 32rem;
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.84rem;
  line-height: 1.5;
  text-align: center;
`

/** Показывает ошибку загрузки агента. */
export const MainAgentAppStateErrorStyled = styled.p`
  max-width: 32rem;
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.84rem;
  line-height: 1.5;
  text-align: center;
`

/** Размещает действия состояния окна агента. */
export const MainAgentAppStateActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
`

/** Формирует корневой контейнер служебных состояний окна агента. */
export const MainAgentAppStyled = styled.div`
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  overflow-y: auto;
  padding: clamp(1rem, 4vw, 2rem);
  background: var(--local-ai-color-surface);
`
