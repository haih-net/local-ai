import { styled } from '@linaria/react'

/** Показывает идентификатор диалога, к которому относятся запросы. */
export const ModelRequestsAppViewDialogStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
  overflow-wrap: anywhere;

  & code {
    color: var(--local-ai-color-text);
    font-family: var(--local-ai-font-mono);
  }
`

/** Размещает идентификатор диалога и действие обновления над списком запросов. */
export const ModelRequestsAppViewToolbarStyled = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 0.85rem;
  border-bottom: 1px solid var(--local-ai-color-border);
  background: var(--local-ai-color-surface-muted);
`

/** Показывает состояние загрузки или пустой список запросов. */
export const ModelRequestsAppViewStateStyled = styled.p`
  max-width: 34rem;
  margin: auto;
  padding: 1.25rem;
  color: var(--local-ai-color-text-muted);
  font-size: 0.84rem;
  line-height: 1.5;
  text-align: center;
`

/** Показывает текст ошибки загрузки запросов. */
export const ModelRequestsAppViewErrorTextStyled = styled.span`
  color: var(--local-ai-color-danger);
  font-size: 0.84rem;
  line-height: 1.5;
`

/** Формирует блок ошибки загрузки запросов с повтором. */
export const ModelRequestsAppViewErrorStyled = styled.div`
  display: grid;
  max-width: 34rem;
  justify-items: center;
  gap: 0.5rem;
  margin: auto;
  padding: 1rem;
  text-align: center;
`

/** Отображает статус копирования тела запроса. */
export const ModelRequestsAppViewCopyStatusStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.74rem;
  line-height: 1.35;
`

/** Отображает метаданные выбранного запроса: ход, попытку и traceId. */
export const ModelRequestsAppViewMetaStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.75rem;
  color: var(--local-ai-color-text-muted);
  font: 400 0.72rem/1.35 var(--local-ai-font-mono);
  overflow-wrap: anywhere;
`

/** Отображает заголовок выбранного запроса в шапке детали. */
export const ModelRequestsAppViewDetailTitleStyled = styled.h2`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.9rem;
  font-weight: 600;
`

/** Размещает заголовок выбранного запроса, действия и статус копирования. */
export const ModelRequestsAppViewDetailHeaderStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
`

/** Формирует область выбранного запроса с переключаемыми видами тела. */
export const ModelRequestsAppViewDetailStyled = styled.div`
  display: flex;
  min-width: 0;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem 0.85rem 0;
`

/** Отображает список запросов диалога вдоль левого края окна. */
export const ModelRequestsAppViewListStyled = styled.div`
  display: flex;
  min-height: 0;
  flex-direction: column;
  gap: 0.2rem;
  overflow-y: auto;
  padding: 0.45rem;
  border-right: 1px solid var(--local-ai-color-border);
  background: var(--local-ai-color-surface-muted);
`

/** Размещает список запросов и тело выбранного запроса. */
export const ModelRequestsAppViewBodyStyled = styled.div`
  display: grid;
  min-height: 0;
  flex: 1;
  grid-template-columns: minmax(11rem, 16rem) minmax(0, 1fr);
`

/** Формирует содержимое окна «Запросы к модели». */
export const ModelRequestsAppViewStyled = styled.div`
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
`
