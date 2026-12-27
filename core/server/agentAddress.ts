import { GraphQLError } from 'graphql'

import type { Agent } from '../agents/AgentService'

/** Минимальный контракт сервиса агентов, нужный для резолва адресата. */
export interface AgentAddressSource {
  readonly list: () => Promise<readonly Agent[]>
  readonly get: (id: string) => Promise<Agent | undefined>
}

/** Сравнивает агентов по дате создания, при равенстве — по id. */
function comparePrimaryAgents(left: Agent, right: Agent): number {
  if (left.createdAt !== right.createdAt) {
    return left.createdAt < right.createdAt ? -1 : 1
  }
  if (left.id === right.id) {
    return 0
  }
  return left.id < right.id ? -1 : 1
}

/** Возвращает ошибку GraphQL `not_found` о ненайденном адресате. */
function notFound(message: string): GraphQLError {
  return new GraphQLError(message, { extensions: { code: 'not_found' } })
}

/**
 * Резолвит адресата запроса к агенту через `AgentService`: пустой `agentId`
 * означает основного агента (первый по `createdAt`), заданный должен
 * существовать среди агентов. Внешние провайдеры адресатами не являются.
 */
export async function resolveAgentAddress(
  agents: AgentAddressSource,
  requestedAgentId: string | null | undefined,
): Promise<string> {
  const requested = requestedAgentId?.trim() ?? ''

  if (requested.length === 0) {
    const primary = (await agents.list()).slice().sort(comparePrimaryAgents)[0]
    if (primary === undefined) {
      throw notFound('Не найдено ни одного агента: сначала создайте агента')
    }
    return primary.id
  }

  const agent = await agents.get(requested)
  if (agent !== undefined) {
    return agent.id
  }

  throw notFound(`Агент ${requested} не найден`)
}
