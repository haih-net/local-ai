import { styled } from '@linaria/react'

/** Формирует корневой контейнер темы с базовыми стилями документа. */
export const ThemeProviderStyled = styled.div`
  min-height: 100%;
  background: var(--local-ai-color-desktop);
  color: var(--local-ai-color-text);
  font-family: var(--local-ai-font-sans);
  font-size: 16px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
`
