import { styled } from '@linaria/react'

/** Подписывает поле формы новой задачи. */
export const TaskManagerNewTaskFormLabelStyled = styled.label`
  color: var(--local-ai-color-text-muted);
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`

/** Группирует подпись и поле формы новой задачи. */
export const TaskManagerNewTaskFormFieldStyled = styled.div`
  display: grid;
  gap: 0.25rem;
`

/** Оформляет общий вид полей формы новой задачи. */
const fieldStyles = `
  min-width: 0;
  padding: 0.45rem 0.55rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.84rem/1.4 var(--local-ai-font-sans);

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

/** Оформляет выбор агента для новой задачи. */
export const TaskManagerNewTaskFormSelectStyled = styled.select`
  ${fieldStyles}
`

/** Оформляет название новой задачи. */
export const TaskManagerNewTaskFormInputStyled = styled.input`
  ${fieldStyles}
`

/** Оформляет текст новой задачи. */
export const TaskManagerNewTaskFormTextareaStyled = styled.textarea`
  ${fieldStyles}
  min-height: 4.2rem;
  resize: vertical;
`

/** Показывает ошибку создания задачи. */
export const TaskManagerNewTaskFormErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.78rem;
`

/** Показывает подсказку при отсутствии настроенных агентов. */
export const TaskManagerNewTaskFormHintStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
`

/** Размещает поля формы новой задачи. */
export const TaskManagerNewTaskFormFieldsStyled = styled.div`
  display: grid;
  gap: 0.45rem;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);

  @media (max-width: 40rem) {
    grid-template-columns: minmax(0, 1fr);
  }
`

/** Размещает действия формы новой задачи. */
export const TaskManagerNewTaskFormActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.55rem;
`

/** Формирует форму создания сохраняемой задачи в таск-менеджере. */
export const TaskManagerNewTaskFormStyled = styled.form`
  display: grid;
  gap: 0.55rem;
  padding: 0.65rem 0.75rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface-muted);
`
