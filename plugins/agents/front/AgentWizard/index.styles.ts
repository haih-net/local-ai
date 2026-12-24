import { styled } from '@linaria/react'

/** Отображает заголовок шага мастера. */
export const AgentWizardStepTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 1rem;
`

/** Формирует индикатор шагов мастера. */
export const AgentWizardStepsStyled = styled.ol`
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  list-style: none;
`

/** Отображает один шаг индикатора мастера. */
export const AgentWizardStepItemStyled = styled.li`
  padding: 0.28rem 0.6rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: 999px;
  color: var(--local-ai-color-text-muted);
  font-size: 0.74rem;
  font-weight: 600;

  &[data-current='true'] {
    border-color: var(--local-ai-color-accent);
    background: color-mix(
      in srgb,
      var(--local-ai-color-accent) 14%,
      transparent
    );
    color: var(--local-ai-color-text);
  }
`

/** Формирует поле мастера. */
export const AgentWizardFieldStyled = styled.div`
  display: grid;
  gap: 0.3rem;
`

/** Отображает подпись поля мастера. */
export const AgentWizardLabelStyled = styled.label`
  color: var(--local-ai-color-text);
  font-size: 0.82rem;
  font-weight: 600;
`

/** Формирует текстовое поле мастера. */
export const AgentWizardInputStyled = styled.input`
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

/** Показывает пояснение к шагу мастера. */
export const AgentWizardHintStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
  line-height: 1.4;
`

/** Показывает ошибку шага мастера. */
export const AgentWizardErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.78rem;
`

/** Группирует кнопки переключения расположения агента. */
export const AgentWizardScopeStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
`

/** Формирует кнопку выбора расположения агента. */
export const AgentWizardScopeButtonStyled = styled.button`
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
export const AgentWizardConfigListStyled = styled.div`
  display: grid;
  gap: 0.5rem;
`

/** Формирует список параметров на шаге подтверждения. */
export const AgentWizardSummaryStyled = styled.dl`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.35rem 0.75rem;
  margin: 0;
  padding: 0.75rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface-muted);
`

/** Отображает термин сводки мастера. */
export const AgentWizardSummaryTermStyled = styled.dt`
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
`

/** Отображает значение сводки мастера. */
export const AgentWizardSummaryValueStyled = styled.dd`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.8rem;
  word-break: break-word;
`

/** Формирует строку кнопок мастера. */
export const AgentWizardActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.5rem;
`

/** Формирует корневой контейнер мастера агента. */
export const AgentWizardStyled = styled.section`
  display: grid;
  gap: 0.85rem;
  min-width: 0;
`
