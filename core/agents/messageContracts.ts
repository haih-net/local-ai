import type {
  AgentContextUsage,
  AgentError,
  AgentJsonValue,
  AgentTokenUsage,
  AgentTurnResult,
} from './contracts'

/** Команда прямого сообщения агенту без создания задачи в runtime. */
export interface SendAgentMessageCommand {
  readonly providerId: string
  readonly message: string
  readonly clientRequestId?: string
  readonly conversationId?: string
  readonly sessionId?: string
  readonly config?: Readonly<Record<string, AgentJsonValue>>
  /** Явное включение отладки запросов к модели на этот ход. */
  readonly debugRequests?: boolean
}

/** Состояние вызова прямого сообщения, который живёт в процессе сервера. */
export type AgentMessageInvocationStatus =
  'running' | 'succeeded' | 'failed' | 'cancelled' | 'interrupted'

/** Публичный снимок вызова сообщения независимо от его транспорта. */
export interface AgentMessageInvocation {
  readonly id: string
  readonly clientRequestId?: string
  readonly providerId: string
  readonly conversationId: string
  readonly status: AgentMessageInvocationStatus
  readonly sessionId?: string
  readonly result?: string
  readonly error?: AgentError
  readonly createdAt: string
  readonly updatedAt: string
}

/** Итоговый ответ агента для нестримингового GraphQL-вызова. */
export type AgentMessageResult =
  | {
      readonly status: 'succeeded'
      readonly providerId: string
      readonly conversationId: string
      readonly invocationId: string
      readonly content: string
      readonly sessionId?: string
    }
  | {
      readonly status: 'failed' | 'cancelled' | 'interrupted'
      readonly providerId: string
      readonly conversationId: string
      readonly invocationId: string
      readonly error: AgentError
    }

/** Тип события общего живого потока агентов. */
export type AgentActivityEventType =
  | 'message.accepted'
  | 'turn.started'
  | 'turn.completed'
  | 'item.started'
  | 'item.delta'
  | 'item.completed'
  | 'interaction.requested'
  | 'session.changed'
  | 'progress'
  | 'warning'
  | 'message.completed'
  | 'message.failed'
  | 'token.usage'
  | 'task.event'

/** Источник события в общем потоке всех обращений к агентам. */
export type AgentActivitySource = 'message' | 'task'

/** Нормализованное событие общего потока и журнала вызова сообщения. */
export interface AgentActivityEvent {
  readonly sequence: number
  readonly source: AgentActivitySource
  readonly type: AgentActivityEventType
  readonly providerId?: string
  readonly conversationId?: string
  readonly invocationId?: string
  readonly taskId?: string
  readonly turnId?: string
  readonly itemId?: string
  readonly itemType?: string
  readonly payload: AgentJsonValue
  readonly createdAt: string
}

/** Событие адаптера, нормализованное в общий формат без привязки к хранилищу. */
export interface AgentActivityEventInput {
  readonly source: AgentActivitySource
  readonly type: AgentActivityEventType
  readonly providerId?: string
  readonly conversationId?: string
  readonly invocationId?: string
  readonly taskId?: string
  readonly turnId?: string
  readonly itemId?: string
  readonly itemType?: string
  readonly payload: AgentJsonValue
  readonly createdAt?: string
}

/** Нагрузка события `token.usage`: накопленный расход хода, шаг и контекст. */
export interface AgentTokenUsagePayload {
  readonly turn: AgentTokenUsage
  readonly step?: AgentTokenUsage
  readonly context: AgentContextUsage
}

/** Переводит расход токенов адаптера в JSON-нагрузку события общего потока. */
export function agentTokenUsagePayload(
  usage: AgentTokenUsagePayload,
): AgentJsonValue {
  return {
    turn: tokenUsageJson(usage.turn),
    ...(usage.step === undefined ? {} : { step: tokenUsageJson(usage.step) }),
    context: {
      tokens: usage.context.tokens,
      window: usage.context.window,
      estimated: usage.context.estimated,
    },
  }
}

/** Преобразует расход токенов в JSON, сохраняя необязательные поля только при наличии. */
function tokenUsageJson(usage: AgentTokenUsage): AgentJsonValue {
  return {
    inputTokens: usage.inputTokens,
    cachedInputTokens: usage.cachedInputTokens,
    ...(usage.cacheWriteInputTokens === undefined
      ? {}
      : { cacheWriteInputTokens: usage.cacheWriteInputTokens }),
    outputTokens: usage.outputTokens,
    ...(usage.reasoningOutputTokens === undefined
      ? {}
      : { reasoningOutputTokens: usage.reasoningOutputTokens }),
    totalTokens: usage.totalTokens,
  }
}

/** Преобразует итог адаптера в итоговый результат прямого сообщения. */
export function agentMessageResultFromTurn(
  result: AgentTurnResult,
  context: {
    readonly providerId: string
    readonly conversationId: string
    readonly invocationId: string
    readonly content: string
    readonly sessionId?: string
  },
): AgentMessageResult {
  if (result.status === 'succeeded') {
    return {
      status: 'succeeded',
      providerId: context.providerId,
      conversationId: context.conversationId,
      invocationId: context.invocationId,
      content: result.result ?? context.content,
      ...(context.sessionId === undefined
        ? {}
        : { sessionId: context.sessionId }),
    }
  }

  const error =
    result.status === 'failed'
      ? result.error
      : {
          code: result.status,
          message:
            result.status === 'cancelled'
              ? 'Выполнение отменено'
              : 'Выполнение прервано',
        }

  return {
    status: result.status,
    providerId: context.providerId,
    conversationId: context.conversationId,
    invocationId: context.invocationId,
    error,
  }
}
