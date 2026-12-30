import { styled } from '@linaria/react'

/** Отображает название агента в шапке диалога. */
export const MainAgentAppChatNameStyled = styled.span`
  color: var(--local-ai-color-text);
  font-size: 0.9rem;
  font-weight: 600;
`

/** Группирует название агента в шапке диалога. */
export const MainAgentAppChatAgentStyled = styled.div`
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
`

/** Группирует контекст диалога и действия в шапке окна. */
export const MainAgentAppChatActionsStyled = styled.div`
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
`

/** Формирует шапку окна диалога с данными агента. */
export const MainAgentAppChatHeaderStyled = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.6rem clamp(0.85rem, 2.5vw, 1.25rem);
  border-bottom: 1px solid var(--local-ai-color-border);
  background: var(--local-ai-color-surface-muted);
`

/** Показывает подсказку в пустом диалоге. */
export const MainAgentAppChatEmptyStyled = styled.p`
  max-width: 34rem;
  margin: auto;
  color: var(--local-ai-color-text-muted);
  font-size: 0.86rem;
  line-height: 1.5;
  text-align: center;
`

/** Показывает состояние загрузки истории диалога. */
export const MainAgentAppChatStateStyled = styled.p`
  margin: auto;
  color: var(--local-ai-color-text-muted);
  font-size: 0.84rem;
  line-height: 1.5;
  text-align: center;
`

/** Показывает текст ошибки загрузки истории диалога. */
export const MainAgentAppChatHistoryErrorTextStyled = styled.span`
  color: var(--local-ai-color-danger);
  font-size: 0.84rem;
  line-height: 1.5;
`

/** Формирует сообщение об ошибке загрузки истории диалога. */
export const MainAgentAppChatHistoryErrorStyled = styled.div`
  display: grid;
  max-width: 34rem;
  justify-items: center;
  gap: 0.5rem;
  margin: 0 auto;
  padding: 0.7rem 0.9rem;
  border: 1px solid
    color-mix(in srgb, var(--local-ai-color-danger) 45%, transparent);
  border-radius: var(--local-ai-radius-medium);
  background: color-mix(in srgb, var(--local-ai-color-danger) 10%, transparent);
  text-align: center;
`

/** Показывает текст предупреждения о неполной загрузке истории диалога. */
export const MainAgentAppChatHistoryWarningTextStyled = styled.span`
  color: var(--local-ai-color-text);
  font-size: 0.84rem;
  line-height: 1.5;
`

/** Формирует предупреждение о неполной загрузке истории диалога. */
export const MainAgentAppChatHistoryWarningStyled = styled.div`
  display: grid;
  max-width: 34rem;
  justify-items: center;
  gap: 0.5rem;
  margin: 0 auto;
  padding: 0.7rem 0.9rem;
  border: 1px solid
    color-mix(in srgb, var(--local-ai-color-accent) 45%, transparent);
  border-radius: var(--local-ai-radius-medium);
  background: color-mix(in srgb, var(--local-ai-color-accent) 10%, transparent);
  text-align: center;
`

/** Формирует строку отладки запросов под шапкой диалога. */
export const MainAgentAppChatDebugBarStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.3rem clamp(0.85rem, 2.5vw, 1.25rem);
  border-bottom: 1px solid var(--local-ai-color-border);
  background: var(--local-ai-color-surface);
`

/** Формирует область переписки с кнопкой прокрутки вниз поверх сообщений. */
export const MainAgentAppChatMessagesAreaStyled = styled.div`
  position: relative;
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
`

/** Формирует прокручиваемую область переписки. */
export const MainAgentAppChatMessagesStyled = styled.div`
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 1rem;
  overflow-y: auto;
  padding: clamp(0.85rem, 2.5vw, 1.25rem);
`

/** Формирует поле ввода сообщения агенту. */
export const MainAgentAppChatInputStyled = styled.textarea`
  min-width: 0;
  min-height: 2.6rem;
  flex: 1;
  padding: 0.5rem 0.65rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.86rem/1.4 var(--local-ai-font-sans);
  resize: vertical;

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`

/** Размещает поле ввода и кнопку отправки под перепиской. */
export const MainAgentAppChatComposerStyled = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
  padding: 0.65rem clamp(0.85rem, 2.5vw, 1.25rem);
  border-top: 1px solid var(--local-ai-color-border);
  background: var(--local-ai-color-surface-muted);
`

/** Формирует корневой контейнер окна диалога с агентом. */
export const MainAgentAppChatStyled = styled.div`
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  background: var(--local-ai-color-surface);
`
