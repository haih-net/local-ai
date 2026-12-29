import { styled } from '@linaria/react'

/** Показывает служебное сообщение загрузки простой формы. */
export const AgentQuickSettingsStatusStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
`

/** Показывает ошибку загрузки простой формы. */
export const AgentQuickSettingsErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.78rem;
`
