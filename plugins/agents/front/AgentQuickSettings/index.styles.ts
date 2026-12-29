import { styled } from '@linaria/react'

/** Отображает заголовок простой формы «Контекст и инструменты». */
export const AgentQuickSettingsTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.95rem;
`

/** Отображает пояснение к простой форме «Контекст и инструменты». */
export const AgentQuickSettingsDescriptionStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
  line-height: 1.4;
`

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

/** Формирует список полей простой формы. */
export const AgentQuickSettingsFieldsStyled = styled.div`
  display: grid;
  gap: 0.55rem;
`

/** Формирует корневой блок простой формы «Контекст и инструменты». */
export const AgentQuickSettingsStyled = styled.section`
  display: grid;
  gap: 0.55rem;
  padding: 0.85rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface);
`
