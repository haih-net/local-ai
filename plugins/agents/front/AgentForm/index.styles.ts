import { styled } from '@linaria/react'

/** Формирует корневой контейнер формы агента. */
export const AgentFormStyled = styled.section`
  display: grid;
  gap: 0.85rem;
  min-width: 0;
`

/** Отображает заголовок формы агента. */
export const AgentFormTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 1rem;
`

/** Отображает заголовок блока формы агента. */
export const AgentFormSectionTitleStyled = styled.h4`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.9rem;
`

/** Формирует поле формы агента. */
export const AgentFormFieldStyled = styled.div`
  display: grid;
  gap: 0.3rem;
`

/** Отображает подпись поля формы агента. */
export const AgentFormLabelStyled = styled.label`
  color: var(--local-ai-color-text);
  font-size: 0.82rem;
  font-weight: 600;
`

/** Формирует текстовое поле формы агента. */
export const AgentFormInputStyled = styled.input`
  min-width: 0;
  padding: 0.45rem 0.6rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.86rem/1.4 var(--local-ai-font-sans);

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`

/** Показывает пояснение к блоку формы агента. */
export const AgentFormHintStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
  line-height: 1.4;
`

/** Показывает ошибку формы агента. */
export const AgentFormErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.78rem;
`

/** Группирует кнопки переключения расположения конфигурации. */
export const AgentFormScopeStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
`

/** Формирует кнопку выбора расположения конфигурации. */
export const AgentFormScopeButtonStyled = styled.button`
  padding: 0.35rem 0.7rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 600 0.8rem/1.2 var(--local-ai-font-sans);
  cursor: pointer;

  &[aria-pressed='true'] {
    border-color: var(--local-ai-color-accent);
    background: var(--local-ai-color-accent);
    color: var(--local-ai-color-accent-text);
  }
`

/** Формирует список существующих конфигураций. */
export const AgentFormConfigListStyled = styled.div`
  display: grid;
  gap: 0.5rem;
`

/** Формирует блок выбора или создания конфигурации агента. */
export const AgentFormConfigStyled = styled.section`
  display: grid;
  gap: 0.55rem;
  padding: 0.85rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface);
`

/** Формирует строку кнопок формы агента. */
export const AgentFormActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
`

/** Показывает статус загрузки формы агента. */
export const AgentFormStatusStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.82rem;
`
