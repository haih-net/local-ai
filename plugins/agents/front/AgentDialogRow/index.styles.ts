import { styled } from '@linaria/react'

/** Группирует название диалога и его раскрываемое превью. */
export const AgentDialogRowContentStyled = styled.div`
  display: grid;
  min-width: 0;
  gap: 0.1rem;
`

/** Отображает название диалога в строке списка. */
export const AgentDialogRowTitleStyled = styled.span`
  color: var(--local-ai-color-text);
  font-size: 0.8rem;
  font-weight: 600;
  overflow-wrap: anywhere;
`

/** Показывает имя агента, с которым идёт общение, в метаданных строки. */
export const AgentDialogRowAgentStyled = styled.span`
  color: var(--local-ai-color-text);
  font: 400 0.7rem/1.4 var(--local-ai-font-mono);
  white-space: nowrap;
`

/** Показывает дату обновления или создания диалога в метаданных строки. */
export const AgentDialogRowDateStyled = styled.time`
  color: var(--local-ai-color-text-muted);
  font: 400 0.68rem/1.4 var(--local-ai-font-mono);
  white-space: nowrap;
`

/** Показывает расход токенов диалога в метаданных строки. */
export const AgentDialogRowTokensStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font: 400 0.68rem/1.4 var(--local-ai-font-mono);
  white-space: nowrap;
`

/** Группирует имя агента, даты и расход токенов под текстом диалога. */
export const AgentDialogRowMetaStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem 0.75rem;
`

/** Формирует строку диалога или треда: название, превью и метаданные снизу. */
export const AgentDialogRowStyled = styled.div`
  display: grid;
  width: 100%;
  gap: 0.3rem;
  padding: 0.45rem 0.55rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
`
