import { styled } from '@linaria/react'

/** Отображает подпись показателя активных задач на широких экранах. */
export const TaskManagerStatusViewStatLabelStyled = styled.span`
  display: none;
  color: var(--local-ai-color-taskbar-muted);
  font-weight: 500;

  @media (min-width: 48em) {
    display: inline;
  }
`

/** Отображает числовое значение показателя активных задач. */
export const TaskManagerStatusViewStatValueStyled = styled.span`
  font-variant-numeric: tabular-nums;
  font-weight: 650;
`

/** Формирует кнопку одного суммарного показателя активных задач. */
export const TaskManagerStatusViewStatStyled = styled.button`
  display: inline-flex;
  min-height: 1.9rem;
  align-items: center;
  gap: 0.25rem;
  padding: 0 0.45rem;
  border: 0;
  border-radius: var(--local-ai-radius-small);
  background: transparent;
  color: var(--local-ai-color-taskbar-text);
  font: 600 0.76rem/1 var(--local-ai-font-sans);
  cursor: pointer;
  transition: background-color 120ms ease;

  &:hover {
    background: var(--local-ai-color-taskbar-hover);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 52%, white);
    outline-offset: -2px;
  }

  & > svg {
    width: 0.9rem;
    height: 0.9rem;
    flex: 0 0 auto;
    color: var(--local-ai-color-taskbar-muted);
  }
`

/** Группирует суммарные показатели активных задач. */
export const TaskManagerStatusViewStatsStyled = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.15rem;
`

/** Отображает число активных диалогов на кнопке агента. */
export const TaskManagerStatusViewAgentBadgeStyled = styled.span`
  position: absolute;
  top: -0.15rem;
  right: -0.2rem;
  display: inline-flex;
  min-width: 1rem;
  height: 1rem;
  align-items: center;
  justify-content: center;
  padding: 0 0.2rem;
  border-radius: 99px;
  background: var(--local-ai-color-accent);
  color: #ffffff;
  font: 700 0.62rem/1 var(--local-ai-font-sans);
`

/** Формирует кнопку-иконку одного работающего агента. */
export const TaskManagerStatusViewAgentStyled = styled.button`
  position: relative;
  display: inline-flex;
  width: 1.9rem;
  height: 1.9rem;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--local-ai-radius-small);
  background: transparent;
  color: var(--local-ai-color-taskbar-text);
  cursor: pointer;
  transition: background-color 120ms ease;

  &:hover {
    background: var(--local-ai-color-taskbar-hover);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 52%, white);
    outline-offset: -2px;
  }

  & > svg {
    width: 0.95rem;
    height: 0.95rem;
  }
`

/** Группирует кнопки-иконки работающих агентов. */
export const TaskManagerStatusViewAgentsStyled = styled.div`
  display: flex;
  align-items: center;
  gap: 0.2rem;
`

/** Формирует кнопку с общим числом выполняющихся задач. */
export const TaskManagerStatusViewSummaryStyled = styled.button`
  display: inline-flex;
  min-height: 1.9rem;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.55rem;
  border: 0;
  border-radius: var(--local-ai-radius-small);
  background: transparent;
  color: var(--local-ai-color-taskbar-text);
  font: 600 0.78rem/1 var(--local-ai-font-sans);
  cursor: pointer;
  transition: background-color 120ms ease;

  &:hover {
    background: var(--local-ai-color-taskbar-hover);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 52%, white);
    outline-offset: -2px;
  }

  & > svg {
    width: 1rem;
    height: 1rem;
    flex: 0 0 auto;
  }
`

/** Формирует корневую группу счётчиков таск-менеджера в верхней панели. */
export const TaskManagerStatusViewStyled = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.35rem;
`
