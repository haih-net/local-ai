import { styled } from '@linaria/react'

/** Поле ввода сообщения агенту. */
export const MainAgentAppChatComposerInputStyled = styled.textarea`
  min-width: 0;
  min-height: 2.6rem;
  flex: 1;
  padding: 0.5rem 0.65rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.86rem/1.4 var(--local-ai-font-sans);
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

/** Формирует строку ввода сообщения с кнопкой отправки или остановки. */
export const MainAgentAppChatComposerStyled = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
  padding: 0.65rem clamp(0.85rem, 2.5vw, 1.25rem);
  border-top: 1px solid var(--local-ai-color-border);
  background: var(--local-ai-color-surface-muted);
`
