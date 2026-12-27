import type { AgentActivityEvent, AgentDialogMessage } from '../api/contracts'
import {
  formatJsonValue,
  readJsonBoolean,
  readJsonField,
  readJsonString,
} from '../api/payload'
import { readTokenUsagePayload } from '../usage'
import type {
  MainAgentActivity,
  MainAgentMessage,
  MainAgentTurn,
} from './interfaces'

/** Создаёт новый ход диалога для отправленного сообщения. */
export const createMainAgentTurn = (
  id: string,
  prompt: string,
): MainAgentTurn => ({
  id,
  prompt,
  messages: [],
  activities: [],
  status: 'streaming',
})

/** Преобразует историю диалога агента в ходы окна для отображения. */
export const createHistoryTurns = (
  messages: readonly AgentDialogMessage[],
): readonly MainAgentTurn[] => {
  const turns: MainAgentTurn[] = []

  messages.forEach((message, index) => {
    if (message.role === 'user') {
      turns.push({
        id: `history-${String(index)}`,
        prompt: message.text,
        messages: [],
        activities: [],
        status: 'succeeded',
      })
      return
    }

    const lastIndex = turns.length - 1
    const lastTurn = turns[lastIndex]

    if (lastTurn === undefined) {
      turns.push({
        id: `history-${String(index)}`,
        prompt: '',
        messages: [{ itemId: `history-${String(index)}`, text: message.text }],
        activities: [],
        status: 'succeeded',
      })
      return
    }

    turns[lastIndex] = {
      ...lastTurn,
      messages: [
        ...lastTurn.messages,
        { itemId: `history-${String(index)}`, text: message.text },
      ],
    }
  })

  return turns
}

/** Добавляет дельту текста в сообщение с указанным itemId. */
const appendMessageText = (
  messages: readonly MainAgentMessage[],
  itemId: string,
  delta: string,
): readonly MainAgentMessage[] => {
  const existing = messages.find((message) => message.itemId === itemId)

  if (existing === undefined) {
    return [...messages, { itemId, text: delta }]
  }

  return messages.map((message) =>
    message.itemId === itemId
      ? { ...message, text: message.text + delta }
      : message,
  )
}

/** Заменяет текст сообщения полным значением из события завершения. */
const setMessageText = (
  messages: readonly MainAgentMessage[],
  itemId: string,
  text: string,
): readonly MainAgentMessage[] => {
  const existing = messages.find((message) => message.itemId === itemId)

  if (existing === undefined) {
    return [...messages, { itemId, text }]
  }

  return messages.map((message) =>
    message.itemId === itemId ? { ...message, text } : message,
  )
}

/** Обновляет или добавляет строку активности по её идентификатору. */
const upsertActivity = (
  activities: readonly MainAgentActivity[],
  activityId: string,
  create: () => MainAgentActivity,
  update: (activity: MainAgentActivity) => MainAgentActivity,
): readonly MainAgentActivity[] => {
  const existing = activities.find((activity) => activity.id === activityId)

  if (existing === undefined) {
    return [...activities, create()]
  }

  return activities.map((activity) =>
    activity.id === activityId ? update(activity) : activity,
  )
}

/** Описывает вход инструмента коротким читаемым текстом. */
const describeToolInput = (event: AgentActivityEvent): string | undefined => {
  const input = readJsonField(event.payload, 'input')

  if (input === undefined) {
    return undefined
  }

  return readJsonString(input, 'command') ?? formatJsonValue(input)
}

/** Применяет событие SSE-потока агента к ходу диалога. */
export const applyStreamEventToTurn = (
  turn: MainAgentTurn,
  event: AgentActivityEvent,
): MainAgentTurn => {
  switch (event.type) {
    case 'item.started': {
      const itemId = event.itemId ?? 'tool'
      const title =
        readJsonString(event.payload, 'name') ?? event.itemType ?? 'Инструмент'

      const detail = describeToolInput(event)

      return {
        ...turn,
        activities: upsertActivity(
          turn.activities,
          itemId,
          () => ({
            id: itemId,
            title,
            ...(detail === undefined ? {} : { detail }),
            status: 'running',
          }),
          (activity) => ({ ...activity, status: 'running' }),
        ),
      }
    }
    case 'item.delta': {
      const itemId = event.itemId ?? 'assistant-message'
      const delta = readJsonString(event.payload, 'text') ?? ''

      return {
        ...turn,
        messages: appendMessageText(turn.messages, itemId, delta),
      }
    }
    case 'item.completed': {
      const itemId = event.itemId ?? 'tool'
      const text = readJsonString(event.payload, 'text')

      if (text !== undefined) {
        return {
          ...turn,
          messages: setMessageText(turn.messages, itemId, text),
        }
      }

      const isError = readJsonBoolean(event.payload, 'isError') === true
      const output = readJsonField(event.payload, 'output')
      const detail = output === undefined ? undefined : formatJsonValue(output)

      return {
        ...turn,
        activities: upsertActivity(
          turn.activities,
          itemId,
          () => ({
            id: itemId,
            title: event.itemType ?? 'Инструмент',
            ...(detail === undefined ? {} : { detail }),
            status: isError ? 'failed' : 'succeeded',
          }),
          (activity) => ({
            ...activity,
            ...(detail === undefined
              ? {}
              : {
                  detail:
                    activity.detail === undefined ||
                    activity.detail.length === 0
                      ? detail
                      : `${activity.detail}\n→ ${detail}`,
                }),
            status: isError ? 'failed' : 'succeeded',
          }),
        ),
      }
    }
    case 'interaction.requested': {
      const kind = readJsonString(event.payload, 'kind')
      const activityId =
        readJsonString(event.payload, 'requestId') ??
        `interaction:${event.sequence}`

      const isInput = kind === 'input'
      const detail = isInput
        ? readJsonString(event.payload, 'prompt')
        : readJsonString(event.payload, 'title')

      return {
        ...turn,
        activities: upsertActivity(
          turn.activities,
          activityId,
          () => ({
            id: activityId,
            title: isInput ? 'Требуется ввод' : 'Требуется подтверждение',
            ...(detail === undefined ? {} : { detail }),
            status: 'running',
          }),
          (activity) => ({ ...activity, status: 'running' }),
        ),
      }
    }
    case 'progress': {
      const message = readJsonString(event.payload, 'message') ?? ''

      return {
        ...turn,
        activities: [
          ...turn.activities,
          {
            id: `progress:${event.sequence}`,
            title: 'Прогресс',
            detail: message,
            status: 'info',
          },
        ],
      }
    }
    case 'warning': {
      const message = readJsonString(event.payload, 'message') ?? ''

      return {
        ...turn,
        activities: [
          ...turn.activities,
          {
            id: `warning:${event.sequence}`,
            title: 'Предупреждение',
            detail: message,
            status: 'info',
          },
        ],
      }
    }
    case 'turn.completed': {
      const status = readJsonString(event.payload, 'status')

      return status === 'cancelled' ? { ...turn, status: 'cancelled' } : turn
    }
    case 'message.completed': {
      const content = readJsonString(event.payload, 'content')
      const messages =
        content !== undefined && turn.messages.length === 0
          ? [{ itemId: 'final', text: content }]
          : turn.messages

      return { ...turn, messages, status: 'succeeded' }
    }
    case 'message.failed': {
      const code = readJsonString(event.payload, 'code')
      const message =
        readJsonString(event.payload, 'message') ??
        'Выполнение завершилось ошибкой'

      return {
        ...turn,
        status:
          code === 'cancelled' || code === 'interrupted'
            ? 'cancelled'
            : 'failed',
        error: { ...(code === undefined ? {} : { code }), message },
      }
    }
    case 'token.usage': {
      const payload = readTokenUsagePayload(event.payload)

      if (payload === undefined) {
        return turn
      }

      return {
        ...turn,
        usage: payload.turn,
        context: payload.context,
      }
    }
    case 'message.accepted':
    case 'turn.started':
    case 'session.changed':
    case 'task.event':
      return turn
  }
}
