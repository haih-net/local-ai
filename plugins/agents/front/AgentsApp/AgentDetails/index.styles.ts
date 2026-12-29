import { styled } from '@linaria/react'

/** Отображает имя выбранного агента. */
export const AgentsAppAgentDetailsNameStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 1rem;
`

/** Группирует имя агента и шестерёнку переключения вида; остаётся вверху при прокрутке. */
export const AgentsAppAgentDetailsHeaderStyled = styled.header`
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  background: var(--local-ai-color-surface-muted);
`

/** Отображает название свойства агента. */
export const AgentsAppAgentDetailsTermStyled = styled.dt`
  color: var(--local-ai-color-text-muted);
  font-size: 0.74rem;
`

/** Отображает значение свойства агента. */
export const AgentsAppAgentDetailsValueStyled = styled.dd`
  margin: 0;
  color: var(--local-ai-color-text);
  font: 400 0.78rem/1.4 var(--local-ai-font-mono);
  overflow-wrap: anywhere;
`

/** Формирует список свойств и путей агента. */
export const AgentsAppAgentDetailsListStyled = styled.dl`
  display: grid;
  gap: 0.35rem;
  margin: 0;
`

/** Показывает содержимое config.toml в режиме просмотра. */
export const AgentsAppAgentDetailsConfigStyled = styled.pre`
  max-height: 12rem;
  margin: 0;
  overflow: auto;
  padding: 0.6rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface-muted);
  color: var(--local-ai-color-text);
  font: 400 0.74rem/1.45 var(--local-ai-font-mono);
  white-space: pre-wrap;
`

/** Размещает действия выбранного агента. */
export const AgentsAppAgentDetailsActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`

/** Формирует панель свойств выбранного агента. */
export const AgentsAppAgentDetailsStyled = styled.section`
  display: grid;
  gap: 0.75rem;
  padding: 0.85rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface-muted);
`
