import { styled } from '@linaria/react'

/** Отображает название шага или инструмента в ответе агента. */
export const MainAgentTurnViewActivityTitleStyled = styled.span`
  font-weight: 600;
`

/** Отображает подробности шага: команду, вывод или предупреждение. */
export const MainAgentTurnViewActivityDetailStyled = styled.pre`
  max-height: 9rem;
  margin: 0;
  overflow: auto;
  color: var(--local-ai-color-text-muted);
  font: 400 0.75rem/1.4 var(--local-ai-font-mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`

/** Формирует строку активности агента с цветом по её состоянию. */
export const MainAgentTurnViewActivityStyled = styled.div`
  display: grid;
  gap: 0.2rem;
  padding: 0.4rem 0.55rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font-size: 0.78rem;

  &[data-status='running'] {
    border-color: color-mix(
      in srgb,
      var(--local-ai-color-accent) 40%,
      var(--local-ai-color-border)
    );
  }

  &[data-status='failed'] {
    color: var(--local-ai-color-danger);
  }

  &[data-status='info'] {
    color: var(--local-ai-color-text-muted);
  }
`

/** Размещает служебные шаги ответа под репликой пользователя. */
export const MainAgentTurnViewActivitiesStyled = styled.div`
  display: grid;
  gap: 0.35rem;
  max-width: 92%;
`

/** Оформляет сообщение пользователя в переписке. */
export const MainAgentTurnViewPromptStyled = styled.div`
  align-self: flex-end;
  max-width: 85%;
  padding: 0.55rem 0.75rem;
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-accent);
  color: var(--local-ai-color-accent-text);
  font-size: 0.875rem;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`

/** Оформляет потоковый ответ агента. */
export const MainAgentTurnViewResponseStyled = styled.div`
  max-width: 92%;
  padding: 0.6rem 0.8rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface-muted);
  color: var(--local-ai-color-text);
  font-size: 0.875rem;
  line-height: 1.5;
`

/** Показывает текущее состояние ожидания ответа или остановки. */
export const MainAgentTurnViewStatusStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
`

/** Отображает код ошибки выполнения реплики. */
export const MainAgentTurnViewErrorCodeStyled = styled.span`
  font: 600 0.72rem/1.2 var(--local-ai-font-mono);
  text-transform: uppercase;
`

/** Показывает ошибку выполнения реплики отдельно от текста ответа. */
export const MainAgentTurnViewErrorStyled = styled.div`
  display: grid;
  gap: 0.2rem;
  max-width: 92%;
  padding: 0.55rem 0.7rem;
  border: 1px solid
    color-mix(in srgb, var(--local-ai-color-danger) 45%, transparent);
  border-radius: var(--local-ai-radius-medium);
  background: color-mix(in srgb, var(--local-ai-color-danger) 10%, transparent);
  color: var(--local-ai-color-danger);
  font-size: 0.82rem;
`

/** Размещает компактный расход хода рядом с ответом агента. */
export const MainAgentTurnViewUsageStyled = styled.div`
  display: flex;
  max-width: 92%;
  justify-content: flex-start;
`

/** Группирует сообщение пользователя, шаги и ответ агента в один обмен. */
export const MainAgentTurnViewStyled = styled.article`
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
`
