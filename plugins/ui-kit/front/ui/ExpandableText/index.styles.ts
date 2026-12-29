import { styled } from '@linaria/react'

/** Формирует текст, который раскрывается по нажатию кнопки. */
export const ExpandableTextContentStyled = styled.span`
  color: var(--local-ai-color-text);
  font-size: 0.82rem;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;

  &[data-tone='muted'] {
    color: var(--local-ai-color-text-muted);
    font-size: 0.74rem;
  }
`

/** Делает раскрываемый текст кнопкой открытия сущности. */
export const ExpandableTextOpenStyled = styled.button`
  padding: 0;
  border: 0;
  background: none;
  color: var(--local-ai-color-text);
  font: inherit;
  font-size: 0.82rem;
  line-height: 1.45;
  text-align: left;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  cursor: pointer;

  &:hover {
    color: var(--local-ai-color-accent);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }

  &[data-tone='muted'] {
    color: var(--local-ai-color-text-muted);
    font-size: 0.74rem;
  }
`

/** Размещает текст и иконку его раскрытия сбоку у верхней строки. */
export const ExpandableTextStyled = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 0.35rem;
`
