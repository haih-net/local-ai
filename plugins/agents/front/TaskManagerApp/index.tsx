import type React from 'react'
import { useCallback, useMemo } from 'react'

import type { AgentActivityConnectionStatus } from '../api/activitySocket'
import { createClientId } from '../api/clientId'
import { createAgentTask } from '../api/tasks'
import {
  isActiveActivityStatus,
  listActivityRequests,
} from '../activity/activityModel'
import type { ActivityRequest } from '../activity/interfaces'
import { useAgentActivity } from '../useAgentActivity'
import { useAgentDirectory } from './hooks/useAgentDirectory'
import { TaskManagerNewTaskForm } from './NewTaskForm'
import { TaskManagerRequestCard } from './RequestCard'
import type { CreateAgentTaskFormInput } from './interfaces'
import {
  TaskManagerAppBodyStyled,
  TaskManagerAppConnectionDotStyled,
  TaskManagerAppConnectionStyled,
  TaskManagerAppEmptyStyled,
  TaskManagerAppHeaderStyled,
  TaskManagerAppListStyled,
  TaskManagerAppNoticeStyled,
  TaskManagerAppSectionStyled,
  TaskManagerAppSectionTitleStyled,
  TaskManagerAppStyled,
  TaskManagerAppTitleStyled,
} from './index.styles'

/** Человекочитаемые названия состояний WebSocket-подписки. */
const CONNECTION_LABELS: Readonly<
  Record<AgentActivityConnectionStatus, string>
> = {
  connecting: 'Подключение…',
  connected: 'Поток подключён',
  disconnected: 'Нет связи',
}

/** Отображает живые запросы всех агентов и ход их выполнения. */
export const TaskManagerApp: React.FC = () => {
  const { applyTaskSnapshot, connectionStatus, hydrationError, requests } =
    useAgentActivity()

  const { agents, error: directoryError } = useAgentDirectory()
  const sortedRequests = useMemo(
    () => listActivityRequests({ requests }),
    [requests],
  )

  const agentNames = useMemo(
    () => new Map(agents.map((agent) => [agent.id, agent.name])),
    [agents],
  )

  const activeRequests = useMemo(
    () =>
      sortedRequests.filter((request) =>
        isActiveActivityStatus(request.status),
      ),
    [sortedRequests],
  )

  const finishedRequests = useMemo(
    () =>
      sortedRequests.filter(
        (request) => !isActiveActivityStatus(request.status),
      ),
    [sortedRequests],
  )

  const connectionLost = connectionStatus === 'disconnected'

  /** Создаёт сохраняемую задачу через runtime и сразу применяет её снимок. */
  const handleCreateTask = useCallback(
    async (input: CreateAgentTaskFormInput): Promise<void> => {
      const task = await createAgentTask({
        clientRequestId: createClientId(),
        agentId: input.agentId,
        prompt: input.prompt,
        ...(input.title === undefined ? {} : { title: input.title }),
      })

      applyTaskSnapshot(task)
    },
    [applyTaskSnapshot],
  )

  /** Возвращает имя агента для подписи карточки, если оно известно. */
  const agentNameFor = useCallback(
    (request: ActivityRequest): string | undefined =>
      request.agentId === undefined
        ? undefined
        : agentNames.get(request.agentId),
    [agentNames],
  )

  return (
    <TaskManagerAppStyled>
      <TaskManagerAppHeaderStyled>
        <TaskManagerAppTitleStyled>Таск-менеджер</TaskManagerAppTitleStyled>
        <TaskManagerAppConnectionStyled data-status={connectionStatus}>
          <TaskManagerAppConnectionDotStyled aria-hidden="true" />
          {CONNECTION_LABELS[connectionStatus]}
        </TaskManagerAppConnectionStyled>
      </TaskManagerAppHeaderStyled>
      {connectionLost ? (
        <TaskManagerAppNoticeStyled role="status">
          Связь с сервером потеряна. После восстановления пропущенные события
          будут догружены.
        </TaskManagerAppNoticeStyled>
      ) : null}
      {hydrationError === undefined ? null : (
        <TaskManagerAppNoticeStyled role="status">
          {`Не удалось загрузить сохранённые задачи: ${hydrationError}`}
        </TaskManagerAppNoticeStyled>
      )}
      <TaskManagerAppBodyStyled>
        <TaskManagerNewTaskForm
          agents={agents}
          error={directoryError}
          onCreate={handleCreateTask}
        />
        {sortedRequests.length === 0 ? (
          <TaskManagerAppEmptyStyled>
            Пока нет запросов. Создайте задачу выше, отправьте сообщение из окна
            агента или через POST /agents/stream — выполнение появится здесь.
          </TaskManagerAppEmptyStyled>
        ) : (
          <>
            {activeRequests.length > 0 ? (
              <TaskManagerAppSectionStyled>
                <TaskManagerAppSectionTitleStyled>
                  {`Выполняются · ${activeRequests.length}`}
                </TaskManagerAppSectionTitleStyled>
                <TaskManagerAppListStyled>
                  {activeRequests.map((request) => (
                    <TaskManagerRequestCard
                      agentName={agentNameFor(request)}
                      connectionLost={connectionLost}
                      key={request.key}
                      request={request}
                    />
                  ))}
                </TaskManagerAppListStyled>
              </TaskManagerAppSectionStyled>
            ) : null}
            {finishedRequests.length > 0 ? (
              <TaskManagerAppSectionStyled>
                <TaskManagerAppSectionTitleStyled>
                  {`Завершённые · ${finishedRequests.length}`}
                </TaskManagerAppSectionTitleStyled>
                <TaskManagerAppListStyled>
                  {finishedRequests.map((request: ActivityRequest) => (
                    <TaskManagerRequestCard
                      agentName={agentNameFor(request)}
                      connectionLost={connectionLost}
                      key={request.key}
                      request={request}
                    />
                  ))}
                </TaskManagerAppListStyled>
              </TaskManagerAppSectionStyled>
            ) : null}
          </>
        )}
      </TaskManagerAppBodyStyled>
    </TaskManagerAppStyled>
  )
}
