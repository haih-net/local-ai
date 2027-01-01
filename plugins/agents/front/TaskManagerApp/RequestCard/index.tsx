import type React from 'react'
import { memo } from 'react'

import { ExpandableText } from '@local-ai/ui-kit'

import type { ActivityItem, ActivityRequest } from '../../activity/interfaces'
import { isActiveActivityStatus } from '../../activity/activityModel'
import { formatJsonValue, readJsonString } from '../../api/payload'
import { TokenUsage } from '../../TokenUsage'
import { formatActivityTime, shortActivityId } from '../format'
import {
  ACTIVITY_STATUS_LABELS,
  activityErrorLabel,
  activityStatusTone,
  isToolFailure,
} from '../status'
import { useRequestActions } from './hooks/useRequestActions'
import { TaskManagerRequestCardActions } from './Actions'
import { TaskManagerRequestCardInteraction } from './Interaction'
import type { TaskManagerRequestCardProps } from './interfaces'
import {
  TaskManagerRequestCardActionsErrorStyled,
  TaskManagerRequestCardBadgeStyled,
  TaskManagerRequestCardErrorCodeStyled,
  TaskManagerRequestCardErrorStyled,
  TaskManagerRequestCardHeaderStyled,
  TaskManagerRequestCardItemHeaderStyled,
  TaskManagerRequestCardItemStatusStyled,
  TaskManagerRequestCardItemStyled,
  TaskManagerRequestCardItemTitleStyled,
  TaskManagerRequestCardLabelStyled,
  TaskManagerRequestCardLogStyled,
  TaskManagerRequestCardMetaStyled,
  TaskManagerRequestCardProgressStyled,
  TaskManagerRequestCardPromptStyled,
  TaskManagerRequestCardProviderStyled,
  TaskManagerRequestCardResultStyled,
  TaskManagerRequestCardStatusStyled,
  TaskManagerRequestCardStyled,
  TaskManagerRequestCardTimeStyled,
  TaskManagerRequestCardTitleStyled,
  TaskManagerRequestCardTurnHeaderStyled,
  TaskManagerRequestCardTurnsStyled,
  TaskManagerRequestCardTurnStyled,
  TaskManagerRequestCardTurnTitleStyled,
  TaskManagerRequestCardUsageStyled,
} from './index.styles'

/** Определяет, есть ли в ходе непустое сообщение агента. */
const hasMessageText = (request: ActivityRequest): boolean =>
  request.turns.some((turn) =>
    turn.items.some((item) => item.kind === 'message' && item.text.length > 0),
  )

/** Описывает вход инструмента: команду строкой, остальное — JSON. */
const describeToolInput = (input: ActivityItem['input']): string => {
  if (input === undefined) {
    return ''
  }

  return readJsonString(input, 'command') ?? formatJsonValue(input)
}

/** Формирует текстовое представление подробностей элемента выполнения. */
const describeItemDetails = (item: ActivityItem): string => {
  if (item.text.length > 0) {
    return item.text
  }

  const input = describeToolInput(item.input)
  const output = formatJsonValue(item.output)

  if (input.length > 0 && output.length > 0) {
    return `${input}\n→ ${output}`
  }

  return input.length > 0 ? input : output
}

/** Формирует подпись текущего хода выполняющегося запроса. */
const describeCurrentTurn = (request: ActivityRequest): string | undefined => {
  if (request.turns.length === 0) {
    return undefined
  }

  const activeIndex =
    request.activeTurnId === undefined
      ? -1
      : request.turns.findIndex((turn) => turn.id === request.activeTurnId)

  const index = activeIndex === -1 ? request.turns.length - 1 : activeIndex
  const turn = request.turns[index]

  if (turn === undefined) {
    return undefined
  }

  return `Ход ${index + 1} из ${request.turns.length} · ${ACTIVITY_STATUS_LABELS[turn.status]}`
}

/** Показывает код ошибки с понятным названием, сохраняя исходный код runtime. */
const describeErrorCode = (code: string): string => {
  const label = activityErrorLabel(code)

  return label === undefined || label === code ? code : `${label} · ${code}`
}

/** Отображает один запрос агента: ходы, инструменты, журнал, результат и ошибку. */
const TaskManagerRequestCardView: React.FC<TaskManagerRequestCardProps> = ({
  agentName,
  connectionLost,
  request,
}) => {
  const { cancel, continueTask, error, pending, respond, sendMessage } =
    useRequestActions(request)

  const isActive = isActiveActivityStatus(request.status)
  const isStale = connectionLost && isActive
  const statusLabel = isStale
    ? 'Нет связи'
    : ACTIVITY_STATUS_LABELS[request.status]

  const statusTone = isStale ? 'danger' : activityStatusTone(request.status)
  const showResult = request.result !== undefined && !hasMessageText(request)
  const currentTurn = isActive ? describeCurrentTurn(request) : undefined
  const errorTone = request.status === 'failed' ? 'danger' : 'neutral'

  return (
    <TaskManagerRequestCardStyled
      aria-label={`Запрос ${request.title}`}
      data-active={isActive}
      data-source={request.source}
    >
      <TaskManagerRequestCardHeaderStyled>
        <TaskManagerRequestCardBadgeStyled
          data-tone={request.source === 'task' ? 'accent' : 'neutral'}
        >
          {request.source === 'task' ? 'Задача' : 'Диалог'}
        </TaskManagerRequestCardBadgeStyled>
        <TaskManagerRequestCardProviderStyled
          title={request.agentId ?? undefined}
        >
          {agentName ?? request.agentId ?? 'провайдер не указан'}
        </TaskManagerRequestCardProviderStyled>
        <TaskManagerRequestCardTimeStyled>
          {formatActivityTime(request.startedAt)}
        </TaskManagerRequestCardTimeStyled>
        {request.usage === undefined && request.context === undefined ? null : (
          <TaskManagerRequestCardUsageStyled>
            {request.usage === undefined ? null : (
              <TokenUsage
                content={{ kind: 'turn', usage: request.usage }}
                label="Расход задачи"
              />
            )}
            {request.context === undefined ? null : (
              <TokenUsage
                content={{ kind: 'context', context: request.context }}
              />
            )}
          </TaskManagerRequestCardUsageStyled>
        )}
        <TaskManagerRequestCardStatusStyled data-tone={statusTone}>
          {statusLabel}
        </TaskManagerRequestCardStatusStyled>
      </TaskManagerRequestCardHeaderStyled>

      {request.source === 'task' && request.title.length > 0 ? (
        <TaskManagerRequestCardTitleStyled>
          {request.title}
        </TaskManagerRequestCardTitleStyled>
      ) : null}

      {currentTurn === undefined ? null : (
        <TaskManagerRequestCardProgressStyled>
          {currentTurn}
        </TaskManagerRequestCardProgressStyled>
      )}

      {request.prompt.length > 0 ? (
        <TaskManagerRequestCardPromptStyled>
          <TaskManagerRequestCardLabelStyled>
            Запрос
          </TaskManagerRequestCardLabelStyled>
          <ExpandableText text={request.prompt} />
        </TaskManagerRequestCardPromptStyled>
      ) : null}

      {request.turns.length > 0 ? (
        <TaskManagerRequestCardTurnsStyled>
          {request.turns.map((turn, index) => (
            <TaskManagerRequestCardTurnStyled key={turn.id}>
              <TaskManagerRequestCardTurnHeaderStyled>
                <TaskManagerRequestCardTurnTitleStyled>
                  {`Ход ${index + 1}`}
                </TaskManagerRequestCardTurnTitleStyled>
                <span>{ACTIVITY_STATUS_LABELS[turn.status]}</span>
                {turn.usage === undefined ? null : (
                  <TokenUsage content={{ kind: 'turn', usage: turn.usage }} />
                )}
              </TaskManagerRequestCardTurnHeaderStyled>
              {turn.items.map((item) => {
                if (item.kind === 'interaction') {
                  return (
                    <TaskManagerRequestCardInteraction
                      interaction={item}
                      key={item.id}
                      onRespond={respond}
                      pending={pending}
                    />
                  )
                }

                const details = describeItemDetails(item)
                const toolFailure = isToolFailure(
                  item.kind,
                  item.isError,
                  item.status,
                )

                return (
                  <TaskManagerRequestCardItemStyled
                    data-kind={item.kind}
                    data-status={item.status}
                    key={item.id}
                  >
                    <TaskManagerRequestCardItemHeaderStyled>
                      <TaskManagerRequestCardItemTitleStyled>
                        {`${item.kind === 'message' ? 'Ответ' : 'Инструмент'} · ${item.title}`}
                      </TaskManagerRequestCardItemTitleStyled>
                      <TaskManagerRequestCardItemStatusStyled
                        data-tone={toolFailure ? 'danger' : undefined}
                      >
                        {toolFailure
                          ? 'Ошибка инструмента'
                          : ACTIVITY_STATUS_LABELS[item.status]}
                      </TaskManagerRequestCardItemStatusStyled>
                    </TaskManagerRequestCardItemHeaderStyled>
                    {details.length > 0 ? (
                      <ExpandableText text={details} />
                    ) : null}
                  </TaskManagerRequestCardItemStyled>
                )
              })}
              {turn.log.map((entry) => (
                <TaskManagerRequestCardLogStyled key={entry.sequence}>
                  {entry.message}
                </TaskManagerRequestCardLogStyled>
              ))}
            </TaskManagerRequestCardTurnStyled>
          ))}
        </TaskManagerRequestCardTurnsStyled>
      ) : null}

      {showResult ? (
        <TaskManagerRequestCardResultStyled>
          <TaskManagerRequestCardLabelStyled>
            Итог
          </TaskManagerRequestCardLabelStyled>
          <ExpandableText limit={200} text={request.result ?? ''} />
        </TaskManagerRequestCardResultStyled>
      ) : null}

      {request.error === undefined ? null : (
        <TaskManagerRequestCardErrorStyled data-tone={errorTone} role="alert">
          {request.error.code === undefined ? null : (
            <TaskManagerRequestCardErrorCodeStyled>
              {describeErrorCode(request.error.code)}
            </TaskManagerRequestCardErrorCodeStyled>
          )}
          {request.error.message}
        </TaskManagerRequestCardErrorStyled>
      )}

      {request.log.map((entry) => (
        <TaskManagerRequestCardLogStyled key={entry.sequence}>
          {entry.message}
        </TaskManagerRequestCardLogStyled>
      ))}

      {error === undefined ? null : (
        <TaskManagerRequestCardActionsErrorStyled role="alert">
          {error}
        </TaskManagerRequestCardActionsErrorStyled>
      )}

      <TaskManagerRequestCardActions
        onCancel={cancel}
        onContinue={continueTask}
        onSendMessage={sendMessage}
        pending={pending}
        request={request}
      />

      {request.taskId !== undefined || request.sessionId !== undefined ? (
        <TaskManagerRequestCardMetaStyled>
          {request.taskId !== undefined ? (
            <span title={request.taskId}>
              {`задача: ${shortActivityId(request.taskId)}`}
            </span>
          ) : null}
          {request.sessionId !== undefined ? (
            <span title={request.sessionId}>
              {`сессия: ${shortActivityId(request.sessionId)}`}
            </span>
          ) : null}
        </TaskManagerRequestCardMetaStyled>
      ) : null}
    </TaskManagerRequestCardStyled>
  )
}

/**
 * Отображает один запрос агента: ходы, инструменты, журнал, результат и ошибку.
 * Карточка перерисовывается только при изменении своего запроса: в потоке
 * активности меняется один запрос, остальные остаются с прежними пропсами.
 */
export const TaskManagerRequestCard = memo(TaskManagerRequestCardView)

TaskManagerRequestCard.displayName = 'TaskManagerRequestCard'
