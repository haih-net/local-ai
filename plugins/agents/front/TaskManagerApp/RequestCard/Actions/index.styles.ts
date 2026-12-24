import { styled } from '@linaria/react'

/** Оформляет поле продолжения задачи или нового сообщения. */
export const TaskManagerRequestCardActionsInputStyled = styled.textarea`
  min-width: 0;
  min-height: 2.4rem;
  flex: 1;
  padding: 0.45rem 0.55rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.84rem/1.4 var(--local-ai-font-sans);
  resize: vertical;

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

/** Размещает поле нового сообщения и кнопку отправки. */
export const TaskManagerRequestCardActionsLabelStyled = styled.label`
  display: grid;
  gap: 0.25rem;
  color: var(--local-ai-color-text-muted);
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`

/** Размещает поле ввода и кнопку действия над запросом. */
export const TaskManagerRequestCardActionsRowStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.45rem;
`

/** Группирует подпись и строку ввода действия над запросом. */
export const TaskManagerRequestCardActionsFormStyled = styled.form`
  display: grid;
  gap: 0.3rem;
`

/** Размещает действия карточки запроса. */
export const TaskManagerRequestCardActionsStyled = styled.div`
  display: grid;
  gap: 0.4rem;
`
