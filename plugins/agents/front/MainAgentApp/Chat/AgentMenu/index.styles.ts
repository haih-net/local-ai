import { styled } from '@linaria/react'

/** Отображает название поля в меню данных агента. */
export const MainAgentAppChatAgentMenuTermStyled = styled.dt`
  color: var(--local-ai-color-text-muted);
  font-size: 0.7rem;
`

/** Отображает значение поля в меню данных агента. */
export const MainAgentAppChatAgentMenuValueStyled = styled.dd`
  margin: 0;
  color: var(--local-ai-color-text);
  font: 400 0.76rem/1.4 var(--local-ai-font-mono);
  overflow-wrap: anywhere;
`

/** Формирует строку с названием и значением поля агента. */
export const MainAgentAppChatAgentMenuRowStyled = styled.div`
  display: grid;
  gap: 0.1rem;
`

/** Группирует поля с данными агента в выпадающем меню. */
export const MainAgentAppChatAgentMenuListStyled = styled.dl`
  display: grid;
  gap: 0.4rem;
  margin: 0;
`

/** Формирует пункт действия в выпадающем меню агента. */
export const MainAgentAppChatAgentMenuActionStyled = styled.button`
  padding: 0.35rem 0.45rem;
  border: 0;
  border-radius: var(--local-ai-radius-small);
  background: transparent;
  color: var(--local-ai-color-text);
  font: 500 0.78rem/1.3 var(--local-ai-font-sans);
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--local-ai-color-surface-hover);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }
`

/** Показывает панель с данными агента поверх содержимого окна. */
export const MainAgentAppChatAgentMenuPanelStyled = styled.div`
  position: absolute;
  top: calc(100% + 0.3rem);
  right: 0;
  z-index: 20;
  display: grid;
  min-width: 15rem;
  max-width: 22rem;
  gap: 0.45rem;
  padding: 0.55rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface);
  box-shadow: var(--local-ai-shadow-window);
`

/** Формирует кнопку выпадающего меню с данными агента. */
export const MainAgentAppChatAgentMenuTriggerStyled = styled.button`
  display: inline-flex;
  width: 1.9rem;
  height: 1.9rem;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--local-ai-radius-small);
  background: transparent;
  color: var(--local-ai-color-text);
  cursor: pointer;

  & > svg {
    width: 1rem;
    height: 1rem;
  }

  &:hover,
  &:focus-visible {
    background: var(--local-ai-color-surface-hover);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }
`

/** Размещает кнопку меню и его панель в шапке диалога. */
export const MainAgentAppChatAgentMenuStyled = styled.div`
  position: relative;
  display: inline-flex;
  align-items: center;
`
