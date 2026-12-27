import { styled } from '@linaria/react'

/** Группирует название диалога и его превью. */
export const AgentsAppAgentDetailsDialogsItemTextStyled = styled.span`
  display: grid;
  min-width: 0;
  gap: 0.1rem;
  text-align: left;
`

/** Отображает название или превью диалога в строке списка. */
export const AgentsAppAgentDetailsDialogsItemTitleStyled = styled.span`
  color: var(--local-ai-color-text);
  font-size: 0.8rem;
  font-weight: 600;
  overflow-wrap: anywhere;
`

/** Показывает превью последнего сообщения диалога. */
export const AgentsAppAgentDetailsDialogsItemPreviewStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.74rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
`

/** Показывает дату последнего обновления диалога. */
export const AgentsAppAgentDetailsDialogsItemDateStyled = styled.time`
  flex: 0 0 auto;
  color: var(--local-ai-color-text-muted);
  font: 400 0.68rem/1.4 var(--local-ai-font-mono);
  white-space: nowrap;
`

/** Формирует строку диалога как кнопку открытия треда. */
export const AgentsAppAgentDetailsDialogsItemStyled = styled.button`
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.45rem 0.55rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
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
