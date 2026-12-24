import { styled } from '@linaria/react'

/** Показывает название запроса подтверждения или ввода. */
export const TaskManagerRequestCardInteractionTitleStyled = styled.span`
  color: var(--local-ai-color-text);
  font-size: 0.8rem;
  font-weight: 600;
`

/** Показывает состояние запроса взаимодействия. */
export const TaskManagerRequestCardInteractionStatusStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.72rem;
`

/** Группирует название и состояние запроса взаимодействия. */
export const TaskManagerRequestCardInteractionHeaderStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
`

/** Подписывает запрошенное действие или его основание. */
export const TaskManagerRequestCardInteractionLabelStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`

/** Группирует подпись и текст внутри запроса взаимодействия. */
export const TaskManagerRequestCardInteractionFieldStyled = styled.div`
  display: grid;
  gap: 0.2rem;
`

/** Размещает кнопки решения по запросу подтверждения. */
export const TaskManagerRequestCardInteractionActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
`

/** Оформляет поле ответа на вопрос агента. */
export const TaskManagerRequestCardInteractionInputStyled = styled.textarea`
  min-width: 0;
  min-height: 2.6rem;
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
`

/** Размещает поле ответа и кнопку отправки. */
export const TaskManagerRequestCardInteractionFormStyled = styled.form`
  display: grid;
  gap: 0.4rem;
  justify-items: start;
`

/** Выделяет ожидающий решения запрос взаимодействия внутри хода. */
export const TaskManagerRequestCardInteractionStyled = styled.div`
  display: grid;
  gap: 0.35rem;
  padding: 0.5rem 0.6rem;
  border: 1px solid
    color-mix(in srgb, var(--local-ai-color-accent) 45%, transparent);
  border-radius: var(--local-ai-radius-small);
  background: color-mix(in srgb, var(--local-ai-color-accent) 8%, transparent);

  &[data-status='succeeded'] {
    border-color: var(--local-ai-color-border);
    background: transparent;
  }
`
