import { Copy, RefreshCw } from 'lucide-react'
import type React from 'react'
import { useCallback, useMemo, useState } from 'react'

import { Button } from '@local-ai/ui-kit'

import { ModelRequestsAppItem } from '../Item'
import {
  formatInferenceRequestBody,
  formatInferenceRequestTime,
} from '../format'
import { ModelRequestsAppRequestView } from '../RequestView'
import type { ModelRequestsAppViewProps } from './interfaces'
import {
  ModelRequestsAppViewBodyStyled,
  ModelRequestsAppViewCopyStatusStyled,
  ModelRequestsAppViewDetailHeaderStyled,
  ModelRequestsAppViewDetailStyled,
  ModelRequestsAppViewDetailTitleStyled,
  ModelRequestsAppViewDialogStyled,
  ModelRequestsAppViewErrorStyled,
  ModelRequestsAppViewErrorTextStyled,
  ModelRequestsAppViewListStyled,
  ModelRequestsAppViewMetaStyled,
  ModelRequestsAppViewStateStyled,
  ModelRequestsAppViewStyled,
  ModelRequestsAppViewToolbarStyled,
} from './index.styles'

/** Показывает список полных запросов диалога к модели и выбранный запрос. */
export const ModelRequestsAppView: React.FC<ModelRequestsAppViewProps> = ({
  agentId,
  dialogId,
  onRetry,
  state,
}) => {
  const [selectedId, setSelectedId] = useState<string>()
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  )

  const requests = state.status === 'ready' ? state.requests : []
  const selected =
    requests.find((request) => request.id === selectedId) ??
    requests[requests.length - 1]

  const selectedPosition =
    selected === undefined
      ? 0
      : requests.findIndex((request) => request.id === selected.id) + 1

  const selectedBody = useMemo(
    () =>
      selected === undefined ? '' : formatInferenceRequestBody(selected.body),
    [selected],
  )

  /** Выбирает запрос для показа его полного тела. */
  const handleSelect = useCallback((id: string): void => {
    setSelectedId(id)
    setCopyStatus('idle')
  }, [])

  /** Копирует полное pretty-JSON тело выбранного запроса в буфер обмена. */
  const handleCopy = useCallback((): void => {
    if (selected === undefined) {
      return
    }

    const clipboard =
      typeof navigator === 'undefined' ? undefined : navigator.clipboard

    if (clipboard === undefined) {
      setCopyStatus('failed')
      return
    }

    void clipboard
      .writeText(selectedBody)
      .then(() => setCopyStatus('copied'))
      .catch(() => setCopyStatus('failed'))
  }, [selected, selectedBody])

  if (agentId === undefined) {
    return (
      <ModelRequestsAppViewStyled>
        <ModelRequestsAppViewStateStyled>
          Откройте «Запросы к модели» кнопкой в окне диалога с агентом — здесь
          показываются запросы выбранного диалога.
        </ModelRequestsAppViewStateStyled>
      </ModelRequestsAppViewStyled>
    )
  }

  const emptyText =
    'Запросов пока нет. Включите «Отладку запросов» и отправьте сообщение — после хода здесь появится полный запрос, который ушёл к модели.'

  return (
    <ModelRequestsAppViewStyled>
      <ModelRequestsAppViewToolbarStyled>
        <ModelRequestsAppViewDialogStyled>
          Диалог: <code>{dialogId ?? 'новый диалог'}</code>
        </ModelRequestsAppViewDialogStyled>
        <Button
          icon={<RefreshCw aria-hidden="true" />}
          isDisabled={dialogId === undefined}
          onPress={onRetry}
          size="small"
          variant="ghost"
        >
          Обновить
        </Button>
      </ModelRequestsAppViewToolbarStyled>
      {dialogId === undefined ? (
        <ModelRequestsAppViewStateStyled>
          {emptyText}
        </ModelRequestsAppViewStateStyled>
      ) : null}
      {dialogId !== undefined && state.status === 'loading' ? (
        <ModelRequestsAppViewStateStyled role="status">
          Загрузка запросов…
        </ModelRequestsAppViewStateStyled>
      ) : null}
      {dialogId !== undefined && state.status === 'error' ? (
        <ModelRequestsAppViewErrorStyled role="alert">
          <ModelRequestsAppViewErrorTextStyled>
            {state.message}
          </ModelRequestsAppViewErrorTextStyled>
          <Button onPress={onRetry} size="small">
            Повторить
          </Button>
        </ModelRequestsAppViewErrorStyled>
      ) : null}
      {dialogId !== undefined &&
      state.status === 'ready' &&
      requests.length === 0 ? (
        <ModelRequestsAppViewStateStyled>
          {emptyText}
        </ModelRequestsAppViewStateStyled>
      ) : null}
      {dialogId !== undefined &&
      state.status === 'ready' &&
      requests.length > 0 ? (
        <ModelRequestsAppViewBodyStyled>
          <ModelRequestsAppViewListStyled
            aria-label="Запросы диалога"
            role="group"
          >
            {requests.map((request, index) => (
              <ModelRequestsAppItem
                isSelected={selected?.id === request.id}
                key={request.id}
                onSelect={handleSelect}
                position={index + 1}
                request={request}
              />
            ))}
          </ModelRequestsAppViewListStyled>
          {selected === undefined ? null : (
            <ModelRequestsAppViewDetailStyled>
              <ModelRequestsAppViewDetailHeaderStyled>
                <ModelRequestsAppViewDetailTitleStyled>
                  Запрос {selectedPosition} из {requests.length}
                </ModelRequestsAppViewDetailTitleStyled>
                <Button
                  icon={<Copy aria-hidden="true" />}
                  onPress={handleCopy}
                  size="small"
                >
                  Копировать
                </Button>
                {copyStatus === 'copied' ? (
                  <ModelRequestsAppViewCopyStatusStyled role="status">
                    Скопировано
                  </ModelRequestsAppViewCopyStatusStyled>
                ) : null}
                {copyStatus === 'failed' ? (
                  <ModelRequestsAppViewCopyStatusStyled role="alert">
                    Не удалось скопировать
                  </ModelRequestsAppViewCopyStatusStyled>
                ) : null}
              </ModelRequestsAppViewDetailHeaderStyled>
              <ModelRequestsAppViewMetaStyled>
                <span>
                  Время: {formatInferenceRequestTime(selected.createdAt)}
                </span>
                <span>Ход: {selected.turnId ?? '—'}</span>
                <span>Попытка: {selected.attempt}</span>
                <span>traceId: {selected.traceId}</span>
              </ModelRequestsAppViewMetaStyled>
              <ModelRequestsAppRequestView body={selected.body} />
            </ModelRequestsAppViewDetailStyled>
          )}
        </ModelRequestsAppViewBodyStyled>
      ) : null}
    </ModelRequestsAppViewStyled>
  )
}
