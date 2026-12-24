import { styled } from '@linaria/react'

/** Отображает имя агента в строке списка. */
export const AgentsAppAgentListItemNameStyled = styled.span`
  overflow: hidden;
  color: var(--local-ai-color-text);
  font-size: 0.84rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
`

/** Показывает папку и область агента в строке списка. */
export const AgentsAppAgentListItemFolderStyled = styled.span`
  overflow: hidden;
  color: var(--local-ai-color-text-muted);
  font: 400 0.7rem/1.4 var(--local-ai-font-mono);
  text-overflow: ellipsis;
  white-space: nowrap;
`

/** Группирует текст строки списка агентов. */
export const AgentsAppAgentListItemTextStyled = styled.span`
  display: grid;
  min-width: 0;
  gap: 0.1rem;
  text-align: left;
`

/** Формирует кнопку выбора агента в списке. */
export const AgentsAppAgentListItemSelectStyled = styled.button`
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  padding: 0.45rem 0.55rem;
  border: 1px solid transparent;
  border-radius: var(--local-ai-radius-small);
  background: transparent;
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

/** Формирует карточку агента в списке. */
export const AgentsAppAgentListItemStyled = styled.li`
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface);

  &[data-active='true'] {
    border-color: var(--local-ai-color-accent);
    background: color-mix(
      in srgb,
      var(--local-ai-color-accent) 8%,
      var(--local-ai-color-surface)
    );
  }
`
