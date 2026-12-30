import { styled } from '@linaria/react'

/** Размещает круглую кнопку прокрутки переписки внизу справа, поверх сообщений. */
export const MainAgentAppChatScrollDownStyled = styled.div`
  position: absolute;
  right: clamp(0.85rem, 2.5vw, 1.25rem);
  bottom: 0.85rem;
  display: flex;
`
