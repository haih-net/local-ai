import { styled } from '@linaria/react'

/** Ограничивает ширину и переносит длинный текст подробностей. */
export const TaskManagerRequestCardTextContentStyled = styled.span`
  color: var(--local-ai-color-text);
  font-size: 0.82rem;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`

/** Размещает текст подробностей и кнопку его раскрытия. */
export const TaskManagerRequestCardTextStyled = styled.div`
  display: grid;
  gap: 0.25rem;
  justify-items: start;
`
