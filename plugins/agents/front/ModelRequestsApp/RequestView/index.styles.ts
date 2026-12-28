import { styled } from '@linaria/react'

/** Оформляет читабельный Markdown-вид запроса к модели. */
export const ModelRequestsAppRequestViewReadableStyled = styled.div`
  min-width: 0;
  padding: 0.75rem 0.85rem;
`

/** Оформляет сырой JSON запроса с переносом длинных строк по ширине окна. */
export const ModelRequestsAppRequestViewRawStyled = styled.pre`
  min-width: 0;
  margin: 0;
  padding: 0.75rem 0.85rem;
  background: var(--local-ai-color-surface-muted);
  color: var(--local-ai-color-text);
  font: 400 0.76rem/1.45 var(--local-ai-font-mono);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
`

/** Размещает переключаемые виды запроса внутри окна. */
export const ModelRequestsAppRequestViewStyled = styled.div`
  display: flex;
  min-width: 0;
  min-height: 0;
  flex: 1;
  flex-direction: column;
`
