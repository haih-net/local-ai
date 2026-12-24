import { styled } from '@linaria/react'

/** Отображает один вариант выпадающего списка. */
export const AutocompleteOptionItemStyled = styled.li`
  display: grid;
  gap: 0.1rem;
  padding: 0.45rem 0.55rem;
  border-radius: calc(var(--local-ai-radius-small) - 0.15rem);
  color: var(--local-ai-color-text);
  cursor: pointer;

  &[data-active='true'],
  &:hover {
    background: var(--local-ai-color-surface-hover);
  }
`

/** Отображает основное название варианта. */
export const AutocompleteOptionItemLabelStyled = styled.span`
  font-size: 0.85rem;
  font-weight: 600;
`

/** Отображает пояснение или идентификатор варианта. */
export const AutocompleteOptionItemDescriptionStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.75rem;
`
