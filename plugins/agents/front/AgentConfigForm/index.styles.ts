import { styled } from '@linaria/react'

/** Отображает заголовок компактной формы «Контекст и инструменты». */
export const AgentConfigFormTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.95rem;
`

/** Отображает пояснение к компактной форме. */
export const AgentConfigFormDescriptionStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
  line-height: 1.4;
`

/** Формирует список полей компактной формы. */
export const AgentConfigFormFieldsStyled = styled.div`
  display: grid;
  gap: 0.55rem;
`

/** Формирует блок главных настроек компактной формы. */
export const AgentConfigFormCompactStyled = styled.section`
  display: grid;
  gap: 0.55rem;
  padding: 0.85rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface);
`

/** Переключает форму между компактным и полным режимом. */
export const AgentConfigFormModeButtonStyled = styled.button`
  justify-self: start;
  padding: 0.4rem 0.8rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 600 0.8rem/1.2 var(--local-ai-font-sans);
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--local-ai-color-surface-hover);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`

/** Формирует строку действий внизу формы настроек. */
export const AgentConfigFormActionsStyled = styled.div`
  display: flex;
  justify-content: flex-start;
  gap: 0.5rem;
`

/** Формирует корневой контейнер единой формы настроек. */
export const AgentConfigFormStyled = styled.form`
  display: grid;
  gap: 0.75rem;
  min-width: 0;
`

/** Формирует блок полей, которые показываются над остальной формой. */
export const AgentConfigFormLeadingStyled = styled.section`
  display: grid;
  gap: 0.55rem;
`
