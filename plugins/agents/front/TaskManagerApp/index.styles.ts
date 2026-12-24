import { styled } from '@linaria/react'

/** Отображает заголовок окна таск-менеджера. */
export const TaskManagerAppTitleStyled = styled.h2`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 1rem;
  line-height: 1.2;
`

/** Показывает состояние WebSocket-подписки на живой поток. */
export const TaskManagerAppConnectionStyled = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--local-ai-color-text-muted);
  font-size: 0.76rem;

  &[data-status='connected'] {
    color: var(--local-ai-color-accent);
  }

  &[data-status='disconnected'] {
    color: var(--local-ai-color-danger);
  }
`

/** Показывает индикатор состояния живого соединения. */
export const TaskManagerAppConnectionDotStyled = styled.span`
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 50%;
  background: currentColor;
`

/** Формирует шапку таск-менеджера с заголовком и состоянием потока. */
export const TaskManagerAppHeaderStyled = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.65rem clamp(0.85rem, 2.5vw, 1.25rem);
  border-bottom: 1px solid var(--local-ai-color-border);
  background: var(--local-ai-color-surface-muted);
`

/** Предупреждает о потере связи и невосстановимых пропущенных событиях. */
export const TaskManagerAppNoticeStyled = styled.p`
  margin: 0;
  padding: 0.5rem clamp(0.85rem, 2.5vw, 1.25rem);
  border-bottom: 1px solid
    color-mix(in srgb, var(--local-ai-color-danger) 35%, transparent);
  background: color-mix(in srgb, var(--local-ai-color-danger) 10%, transparent);
  color: var(--local-ai-color-danger);
  font-size: 0.78rem;
`

/** Показывает подсказку при отсутствии запросов. */
export const TaskManagerAppEmptyStyled = styled.p`
  max-width: 34rem;
  margin: auto;
  color: var(--local-ai-color-text-muted);
  font-size: 0.86rem;
  line-height: 1.5;
  text-align: center;
`

/** Отображает счётчик раздела с активными или завершёнными запросами. */
export const TaskManagerAppSectionTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.74rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`

/** Размещает карточки запросов одного раздела. */
export const TaskManagerAppListStyled = styled.div`
  display: grid;
  gap: 0.6rem;
`

/** Группирует заголовок и список карточек раздела. */
export const TaskManagerAppSectionStyled = styled.section`
  display: grid;
  gap: 0.45rem;
`

/** Формирует прокручиваемую область карточек таск-менеджера. */
export const TaskManagerAppBodyStyled = styled.div`
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.9rem;
  overflow-y: auto;
  padding: clamp(0.85rem, 2.5vw, 1.25rem);
`

/** Формирует корневой контейнер окна таск-менеджера. */
export const TaskManagerAppStyled = styled.div`
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  background: var(--local-ai-color-surface);
`
