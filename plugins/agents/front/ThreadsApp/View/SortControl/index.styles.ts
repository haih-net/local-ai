import { styled } from '@linaria/react'

/** Формирует подпись панели сортировки тредов. */
export const ThreadsAppSortControlLabelStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.74rem;
  line-height: 1.35;
`

/** Формирует ряд кнопок сортировки. */
export const ThreadsAppSortControlRowStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
`

/** Формирует кнопку выбора поля или направления сортировки. */
export const ThreadsAppSortControlButtonStyled = styled.button`
  padding: 0.3rem 0.55rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.76rem/1.3 var(--local-ai-font-sans);
  cursor: pointer;

  &:hover {
    background: var(--local-ai-color-surface-hover);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }

  &[aria-pressed='true'] {
    border-color: var(--local-ai-color-accent);
    background: color-mix(
      in srgb,
      var(--local-ai-color-accent) 16%,
      var(--local-ai-color-surface)
    );
    font-weight: 600;
  }
`

/** Формирует корневой блок выбора сортировки списка тредов. */
export const ThreadsAppSortControlStyled = styled.div`
  display: grid;
  align-content: start;
  gap: 0.35rem;
`
