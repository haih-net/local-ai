import { styled } from '@linaria/react'

/** Показывает источник запроса: прямое сообщение или задачу. */
export const TaskManagerRequestCardBadgeStyled = styled.span`
  padding: 0.1rem 0.45rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: 999px;
  color: var(--local-ai-color-text-muted);
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;

  &[data-tone='accent'] {
    border-color: color-mix(
      in srgb,
      var(--local-ai-color-accent) 45%,
      transparent
    );
    color: var(--local-ai-color-accent);
  }
`

/** Показывает агента или профиль, обработавший запрос. */
export const TaskManagerRequestCardProviderStyled = styled.span`
  min-width: 0;
  color: var(--local-ai-color-text);
  font-size: 0.8rem;
  font-weight: 600;
  overflow-wrap: anywhere;
`

/** Показывает время начала запроса. */
export const TaskManagerRequestCardTimeStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font: 400 0.74rem/1.2 var(--local-ai-font-mono);
`

/** Показывает статус запроса с цветом по его состоянию. */
export const TaskManagerRequestCardStatusStyled = styled.span`
  margin-left: auto;
  color: var(--local-ai-color-text-muted);
  font-size: 0.76rem;
  font-weight: 600;

  &[data-tone='accent'] {
    color: var(--local-ai-color-accent);
  }

  &[data-tone='danger'] {
    color: var(--local-ai-color-danger);
  }
`

/** Группирует расход токенов по задаче и контекст шага в шапке карточки. */
export const TaskManagerRequestCardUsageStyled = styled.div`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
`

/** Группирует бейдж, провайдера, время и статус в шапке карточки. */
export const TaskManagerRequestCardHeaderStyled = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
`

/** Показывает название сохраняемой задачи. */
export const TaskManagerRequestCardTitleStyled = styled.h4`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.86rem;
  font-weight: 600;
  overflow-wrap: anywhere;
`

/** Подписывает раздел карточки запроса. */
export const TaskManagerRequestCardLabelStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`

/** Показывает исходный текст запроса пользователя. */
export const TaskManagerRequestCardPromptStyled = styled.div`
  display: grid;
  gap: 0.2rem;
`

/** Показывает текущий ход выполняющегося запроса. */
export const TaskManagerRequestCardProgressStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-accent);
  font-size: 0.74rem;
  font-weight: 600;
`

/** Показывает ошибку действия над запросом. */
export const TaskManagerRequestCardActionsErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.76rem;
`

/** Подписывает номер и статус хода внутри запроса. */
export const TaskManagerRequestCardTurnHeaderStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  color: var(--local-ai-color-text-muted);
  font-size: 0.72rem;
`

/** Отображает название хода. */
export const TaskManagerRequestCardTurnTitleStyled = styled.span`
  color: var(--local-ai-color-text);
  font-weight: 600;
`

/** Отображает название элемента выполнения внутри хода. */
export const TaskManagerRequestCardItemTitleStyled = styled.span`
  color: var(--local-ai-color-text);
  font-size: 0.8rem;
  font-weight: 600;
`

/** Показывает статус элемента выполнения. */
export const TaskManagerRequestCardItemStatusStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.72rem;

  &[data-tone='danger'] {
    color: var(--local-ai-color-danger);
    font-weight: 600;
  }
`

/** Группирует название и статус элемента выполнения. */
export const TaskManagerRequestCardItemHeaderStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
`

/** Выделяет элемент выполнения внутри хода цветом по его статусу. */
export const TaskManagerRequestCardItemStyled = styled.div`
  display: grid;
  gap: 0.25rem;
  padding-left: 0.5rem;
  border-left: 2px solid var(--local-ai-color-border);

  &[data-status='running'] {
    border-left-color: var(--local-ai-color-accent);
  }

  &[data-status='failed'] {
    border-left-color: var(--local-ai-color-danger);
  }
`

/** Размещает элементы и журнал одного хода. */
export const TaskManagerRequestCardTurnStyled = styled.div`
  display: grid;
  gap: 0.4rem;
`

/** Размещает ходы запроса вертикальным списком. */
export const TaskManagerRequestCardTurnsStyled = styled.div`
  display: grid;
  gap: 0.6rem;
`

/** Показывает итоговый результат запроса без дублирования сообщений хода. */
export const TaskManagerRequestCardResultStyled = styled.div`
  display: grid;
  gap: 0.2rem;
`

/** Отображает код ошибки выполнения запроса. */
export const TaskManagerRequestCardErrorCodeStyled = styled.span`
  font: 600 0.7rem/1.2 var(--local-ai-font-mono);
  text-transform: uppercase;
`

/** Показывает ошибку выполнения запроса или его отмену. */
export const TaskManagerRequestCardErrorStyled = styled.div`
  display: grid;
  gap: 0.2rem;
  padding: 0.45rem 0.55rem;
  border: 1px solid
    color-mix(in srgb, var(--local-ai-color-danger) 45%, transparent);
  border-radius: var(--local-ai-radius-small);
  background: color-mix(in srgb, var(--local-ai-color-danger) 10%, transparent);
  color: var(--local-ai-color-danger);
  font-size: 0.78rem;

  &[data-tone='neutral'] {
    border-color: var(--local-ai-color-border);
    background: var(--local-ai-color-surface-muted);
    color: var(--local-ai-color-text-muted);
  }
`

/** Показывает служебное сообщение журнала запроса или хода. */
export const TaskManagerRequestCardLogStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.74rem;
  line-height: 1.4;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`

/** Показывает технические идентификаторы запроса для отладки. */
export const TaskManagerRequestCardMetaStyled = styled.footer`
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.8rem;
  color: var(--local-ai-color-text-muted);
  font: 400 0.7rem/1.4 var(--local-ai-font-mono);
  overflow-wrap: anywhere;
`

/** Формирует карточку одного запроса агента в таск-менеджере. */
export const TaskManagerRequestCardStyled = styled.article`
  display: grid;
  gap: 0.55rem;
  padding: 0.65rem 0.75rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface);

  &[data-active='true'] {
    border-color: color-mix(
      in srgb,
      var(--local-ai-color-accent) 40%,
      var(--local-ai-color-border)
    );
  }
`
