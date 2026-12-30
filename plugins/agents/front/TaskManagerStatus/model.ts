import { isActiveActivityStatus } from '../activity/activityModel'
import type { ActivityRequest } from '../activity/interfaces'
import type {
  TaskManagerActivitySummary,
  TaskManagerAgentStatus,
} from './interfaces'

/** Подпись для запросов, у которых не указан идентификатор агента. */
const UNKNOWN_AGENT_NAME = 'Агент не указан'

/** Считает ходы и вызовы инструментов в одном запросе. */
const countRequestActivity = (
  request: ActivityRequest,
): { readonly turns: number; readonly toolCalls: number } => {
  let toolCalls = 0

  for (const turn of request.turns) {
    for (const item of turn.items) {
      if (item.kind === 'tool') {
        toolCalls += 1
      }
    }
  }

  return { turns: request.turns.length, toolCalls }
}

/** Агрегирует активные запросы агентов в сводку для верхней панели. */
export const summarizeTaskManagerActivity = (
  requests: readonly ActivityRequest[],
  agentNames: ReadonlyMap<string, string>,
): TaskManagerActivitySummary => {
  const dialogsByAgent = new Map<string, number>()
  let activeRequests = 0
  let contextTokens = 0
  let turns = 0
  let toolCalls = 0

  for (const request of requests) {
    if (!isActiveActivityStatus(request.status)) {
      continue
    }

    const agentId = request.agentId ?? ''
    dialogsByAgent.set(agentId, (dialogsByAgent.get(agentId) ?? 0) + 1)

    const counted = countRequestActivity(request)

    activeRequests += 1
    contextTokens += request.context?.tokens ?? 0
    turns += counted.turns
    toolCalls += counted.toolCalls
  }

  const agents: TaskManagerAgentStatus[] = [...dialogsByAgent.entries()]
    .map(([agentId, activeDialogs]) => ({
      agentId,
      name:
        agentId.length === 0
          ? UNKNOWN_AGENT_NAME
          : (agentNames.get(agentId) ?? agentId),
      activeDialogs,
    }))
    .sort((left, right) => left.name.localeCompare(right.name, 'ru'))

  return {
    agents,
    totals: {
      requests: activeRequests,
      contextTokens,
      turns,
      toolCalls,
    },
  }
}
