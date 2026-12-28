import { styled } from '@linaria/react'

/** Отображает заголовок раздела подсказки. */
export const MainAgentAppChatDebugRequestsHelpTitleStyled = styled.span`
  color: var(--local-ai-color-text);
  font-weight: 600;
`

/** Отображает текст раздела подсказки. */
export const MainAgentAppChatDebugRequestsHelpTextStyled = styled.span`
  color: var(--local-ai-color-text-muted);
`

/** Выделяет путь или имя флага в подсказке. */
export const MainAgentAppChatDebugRequestsHelpCodeStyled = styled.code`
  padding: 0.05rem 0.25rem;
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface-muted);
  color: var(--local-ai-color-text);
  font: 400 0.72rem/1.4 var(--local-ai-font-mono);
  overflow-wrap: anywhere;
`

/** Группирует разделы подсказки внутри попапа. */
export const MainAgentAppChatDebugRequestsHelpSectionStyled = styled.div`
  display: grid;
  gap: 0.1rem;
`

/** Группирует пояснения в содержимом попапа. */
export const MainAgentAppChatDebugRequestsHelpStyled = styled.div`
  display: grid;
  gap: 0.55rem;
`

/** Размещает флажок и подсказку в строке отладки. */
export const MainAgentAppChatDebugRequestsStyled = styled.div`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
`
