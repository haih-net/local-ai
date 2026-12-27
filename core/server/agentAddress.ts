import { GraphQLError } from 'graphql'

import type { Agent } from '../agents/AgentService'

/** Минимальный контракт сервиса агентов, нужный для резолва адресата. */
export interface AgentAddressSource {
  readonly list: () => Promise<readonly Agent[]>
  readonly get: (id: string) => Promise<Agent | undefined>
  /** Проверяет, зарегистрирован ли провайдер-не-агент (внешний адаптер вроде openrouter). */
  readonly hasRegisteredProvider?: (id: string) => boolean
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
 * Резолвит адресата запроса к агенту: пустой `providerId` означает
 * основного агента (первый по `createdAt`), заданный — должен существовать.
 */
export async function resolveAgentAddress(
  agents: AgentAddressSource,
  requestedProviderId: string | null | undefined,
): Promise<string> {
  const requested = requestedProviderId?.trim() ?? ''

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

  if (agents.hasRegisteredProvider?.(requested) === true) {
    return requested
  }

  throw notFound(`Агент ${requested} не найден`)
}
