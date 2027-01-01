import type React from 'react'
import { useContext, useMemo } from 'react'

import { AgentActivityContext } from '../ActivityProvider/context'
import { EMPTY_ACTIVITY_SNAPSHOT } from '../activity/activityModel'
import { useAgentDirectory } from '../TaskManagerApp/hooks/useAgentDirectory'
import { summarizeTaskManagerActivity } from './model'
import { TaskManagerStatusView } from './View'
import type { TaskManagerStatusProps } from './interfaces'

/** Подключает счётчики активных задач к живому потоку агентов для верхней панели. */
export const TaskManagerStatus: React.FC<TaskManagerStatusProps> = ({
  onOpen,
}) => {
  const activity = useContext(AgentActivityContext)
  const hasActivityProvider = activity !== undefined
  const { agents } = useAgentDirectory(hasActivityProvider)
  const requests = activity?.requests ?? EMPTY_ACTIVITY_SNAPSHOT.requests
  const agentNames = useMemo(
    () => new Map(agents.map((agent) => [agent.id, agent.name])),
    [agents],
  )

  const summary = useMemo(
    () => summarizeTaskManagerActivity(requests, agentNames),
    [agentNames, requests],
  )

  return <TaskManagerStatusView onOpen={onOpen} summary={summary} />
}
