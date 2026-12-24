import { styled } from '@linaria/react'

/** Затемняет интерфейс под диалогом подтверждения. */
export const AgentsAppConfirmDialogBackdropStyled = styled.div`
  position: fixed;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: color-mix(
    in srgb,
    var(--local-ai-color-desktop-shade) 55%,
    transparent
  );
`

/** Отображает заголовок диалога подтверждения. */
export const AgentsAppConfirmDialogTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 1rem;
`

/** Отображает текст диалога подтверждения удаления. */
export const AgentsAppConfirmDialogTextStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.82rem;
  line-height: 1.45;
`

/** Размещает действия подтверждения и отмены. */
export const AgentsAppConfirmDialogActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.5rem;
`

/** Формирует окно подтверждения удаления агента. */
export const AgentsAppConfirmDialogStyled = styled.div`
  display: grid;
  width: min(24rem, 100%);
  gap: 0.7rem;
  padding: 1rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-large);
  background: var(--local-ai-color-surface);
  box-shadow: var(--local-ai-shadow-window);
`
