import { styled } from '@linaria/react'

/** Группирует название диалога и его раскрываемое превью. */
export const AgentsAppAgentDetailsDialogsItemContentStyled = styled.div`
  display: grid;
  min-width: 0;
  gap: 0.1rem;
`

/** Отображает название диалога в строке списка. */
export const AgentsAppAgentDetailsDialogsItemTitleStyled = styled.span`
  color: var(--local-ai-color-text);
  font-size: 0.8rem;
  font-weight: 600;
  overflow-wrap: anywhere;
`

/** Показывает дату последнего обновления диалога под текстом строки. */
export const AgentsAppAgentDetailsDialogsItemDateStyled = styled.time`
  justify-self: start;
  color: var(--local-ai-color-text-muted);
  font: 400 0.68rem/1.4 var(--local-ai-font-mono);
  white-space: nowrap;
`

/** Формирует строку диалога в списке: название, текст, иконка раскрытия и дата снизу. */
export const AgentsAppAgentDetailsDialogsItemStyled = styled.div`
  display: grid;
  width: 100%;
  gap: 0.3rem;
  padding: 0.45rem 0.55rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
`
