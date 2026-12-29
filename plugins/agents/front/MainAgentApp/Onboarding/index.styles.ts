import { styled } from '@linaria/react'

/** Показывает значок мастера и пустого состояния агента. */
export const MainAgentAppOnboardingIconStyled = styled.span`
  display: inline-flex;
  width: 3rem;
  height: 3rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.9rem;
  background: color-mix(in srgb, var(--local-ai-color-accent) 14%, transparent);
  color: var(--local-ai-color-accent);

  & > svg {
    width: 1.5rem;
    height: 1.5rem;
  }
`

/** Отображает заголовок приглашения создать агента. */
export const MainAgentAppOnboardingTitleStyled = styled.h2`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: clamp(1.15rem, 2.6vw, 1.45rem);
  line-height: 1.2;
`

/** Отображает пояснение к созданию агента. */
export const MainAgentAppOnboardingDescriptionStyled = styled.p`
  max-width: 32rem;
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.86rem;
  line-height: 1.5;
  text-align: center;
`

/** Размещает действия онбординга или пустого состояния. */
export const MainAgentAppOnboardingActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
`

/** Ограничивает ширину формы контекста и инструментов онбординга. */
export const MainAgentAppOnboardingQuickSettingsStyled = styled.div`
  width: min(32rem, 100%);
`

/** Показывает ошибку быстрого создания агента. */
export const MainAgentAppOnboardingErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.8rem;
`

/** Формирует корневой контейнер онбординга агента. */
export const MainAgentAppOnboardingStyled = styled.div`
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  overflow-y: auto;
  padding: clamp(1rem, 4vw, 2rem);
  background: var(--local-ai-color-surface);
`
