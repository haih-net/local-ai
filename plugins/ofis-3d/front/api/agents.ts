import { requestGraphql } from '@local-ai/plugin-contracts/front'

import type { Ofis3dAgent } from '../interfaces'
import type { Ofis3dAgentsQueryData } from './interfaces'

/** Поля агента: тот же набор, что запрашивает окно «Агенты». */
const AGENT_FIELDS = `
  id
  name
  configId
  configName
  settings
  createdAt
  updatedAt
`

const AGENTS_QUERY = `query Agents {
  agents { ${AGENT_FIELDS} }
}`

/**
 * Ставит агентов в стабильном порядке: по имени, при одинаковых именах — по
 * идентификатору. От порядка зависит расстановка рабочих мест на сцене.
 */
export const sortOfis3dAgents = (
  agents: readonly Ofis3dAgent[],
): readonly Ofis3dAgent[] =>
  [...agents].sort(
    (left, right) =>
      left.name.localeCompare(right.name, 'ru') ||
      left.id.localeCompare(right.id),
  )

/** Загружает агентов компании из ядра для расстановки на сцене 3D-офиса. */
export async function fetchOfis3dAgents(
  signal?: AbortSignal,
): Promise<readonly Ofis3dAgent[]> {
  const data = await requestGraphql<Ofis3dAgentsQueryData>(
    AGENTS_QUERY,
    {},
    signal,
  )

  return sortOfis3dAgents(data.agents.map(({ id, name }) => ({ id, name })))
}
