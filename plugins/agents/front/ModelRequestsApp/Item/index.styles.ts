import { styled } from '@linaria/react'

/** Отображает номер запроса в списке окна «Запросы к модели». */
export const ModelRequestsAppItemTitleStyled = styled.span`
  color: var(--local-ai-color-text);
  font: 600 0.8rem/1.3 var(--local-ai-font-sans);
`

/** Отображает время и параметры хода в строке запроса. */
export const ModelRequestsAppItemMetaStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font: 400 0.7rem/1.35 var(--local-ai-font-mono);
  overflow-wrap: anywhere;
`

/** Формирует кнопку запроса в списке с признаком выбора. */
export const ModelRequestsAppItemStyled = styled.button`
  display: grid;
  gap: 0.15rem;
  padding: 0.45rem 0.55rem;
  border: 1px solid transparent;
  border-radius: var(--local-ai-radius-small);
  background: transparent;
  color: var(--local-ai-color-text);
  text-align: left;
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

  &[data-selected='true'] {
    border-color: var(--local-ai-color-accent);
    background: color-mix(
      in srgb,
      var(--local-ai-color-accent) 12%,
      transparent
    );
  }
`
