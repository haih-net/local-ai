import { styled } from '@linaria/react'

/** Формирует карточку выбора существующей конфигурации. */
export const AgentWizardConfigCardStyled = styled.button`
  display: grid;
  gap: 0.2rem;
  padding: 0.65rem 0.75rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  text-align: left;
  cursor: pointer;

  &[aria-pressed='true'] {
    border-color: var(--local-ai-color-accent);
    background: color-mix(
      in srgb,
      var(--local-ai-color-accent) 10%,
      transparent
    );
  }
`

/** Отображает название карточки конфигурации. */
export const AgentWizardConfigCardNameStyled = styled.span`
  font-size: 0.86rem;
  font-weight: 600;
`

/** Отображает краткую сводку провайдера и модели конфигурации. */
export const AgentWizardConfigCardMetaStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.75rem;
`
