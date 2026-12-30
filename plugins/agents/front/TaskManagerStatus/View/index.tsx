import { Bot, Footprints, Gauge, ListTodo, Wrench } from 'lucide-react'
import type React from 'react'

import { formatCompactTokenCount, formatFullTokenCount } from '../../usage'
import {
  TaskManagerStatusViewAgentBadgeStyled,
  TaskManagerStatusViewAgentStyled,
  TaskManagerStatusViewAgentsStyled,
  TaskManagerStatusViewStatLabelStyled,
  TaskManagerStatusViewStatStyled,
  TaskManagerStatusViewStatsStyled,
  TaskManagerStatusViewStatValueStyled,
  TaskManagerStatusViewSummaryStyled,
  TaskManagerStatusViewStyled,
} from './index.styles'
import type { TaskManagerStatusViewProps } from './interfaces'

/** Отображает счётчики активных задач таск-менеджера в верхней панели. */
export const TaskManagerStatusView: React.FC<TaskManagerStatusViewProps> = ({
  onOpen,
  summary,
}) => {
  const { agents, totals } = summary
  const contextTitle = `Суммарный контекст активных задач: ${formatFullTokenCount(totals.contextTokens)}`
  const turnsTitle = `Суммарные ходы активных задач: ${totals.turns}`
  const toolCallsTitle = `Суммарные вызовы инструментов активных задач: ${totals.toolCalls}`

  return (
    <TaskManagerStatusViewStyled aria-label="Таск-менеджер" role="group">
      <TaskManagerStatusViewSummaryStyled
        aria-label={`Выполняется задач: ${totals.requests}. Открыть таск-менеджер`}
        onClick={onOpen}
        title="Открыть таск-менеджер"
        type="button"
      >
        <ListTodo aria-hidden="true" />
        <span>{`Задач: ${totals.requests}`}</span>
      </TaskManagerStatusViewSummaryStyled>

      {agents.length === 0 ? null : (
        <TaskManagerStatusViewAgentsStyled>
          {agents.map((agent) => (
            <TaskManagerStatusViewAgentStyled
              aria-label={`${agent.name}: активных диалогов ${agent.activeDialogs}. Открыть таск-менеджер`}
              key={agent.agentId.length === 0 ? 'unknown' : agent.agentId}
              onClick={onOpen}
              title={`${agent.name} — активных диалогов: ${agent.activeDialogs}`}
              type="button"
            >
              <Bot aria-hidden="true" />
              <TaskManagerStatusViewAgentBadgeStyled aria-hidden="true">
                {agent.activeDialogs}
              </TaskManagerStatusViewAgentBadgeStyled>
            </TaskManagerStatusViewAgentStyled>
          ))}
        </TaskManagerStatusViewAgentsStyled>
      )}

      <TaskManagerStatusViewStatsStyled>
        <TaskManagerStatusViewStatStyled
          aria-label={contextTitle}
          onClick={onOpen}
          title={contextTitle}
          type="button"
        >
          <Gauge aria-hidden="true" />
          <TaskManagerStatusViewStatValueStyled>
            {formatCompactTokenCount(totals.contextTokens)}
          </TaskManagerStatusViewStatValueStyled>
          <TaskManagerStatusViewStatLabelStyled>
            Контекст
          </TaskManagerStatusViewStatLabelStyled>
        </TaskManagerStatusViewStatStyled>
        <TaskManagerStatusViewStatStyled
          aria-label={turnsTitle}
          onClick={onOpen}
          title={turnsTitle}
          type="button"
        >
          <Footprints aria-hidden="true" />
          <TaskManagerStatusViewStatValueStyled>
            {totals.turns}
          </TaskManagerStatusViewStatValueStyled>
          <TaskManagerStatusViewStatLabelStyled>
            Ходы
          </TaskManagerStatusViewStatLabelStyled>
        </TaskManagerStatusViewStatStyled>
        <TaskManagerStatusViewStatStyled
          aria-label={toolCallsTitle}
          onClick={onOpen}
          title={toolCallsTitle}
          type="button"
        >
          <Wrench aria-hidden="true" />
          <TaskManagerStatusViewStatValueStyled>
            {totals.toolCalls}
          </TaskManagerStatusViewStatValueStyled>
          <TaskManagerStatusViewStatLabelStyled>
            Инструменты
          </TaskManagerStatusViewStatLabelStyled>
        </TaskManagerStatusViewStatStyled>
      </TaskManagerStatusViewStatsStyled>
    </TaskManagerStatusViewStyled>
  )
}
