import type React from 'react'
import { memo, useMemo } from 'react'

import { Markdown } from '@local-ai/ui-kit'

import { TokenUsage } from '../../TokenUsage'
import type { MainAgentTurnViewProps } from '../interfaces'
import {
  MainAgentTurnViewActivitiesStyled,
  MainAgentTurnViewActivityDetailStyled,
  MainAgentTurnViewActivityStyled,
  MainAgentTurnViewActivityTitleStyled,
  MainAgentTurnViewErrorCodeStyled,
  MainAgentTurnViewErrorStyled,
  MainAgentTurnViewPromptStyled,
  MainAgentTurnViewResponseStyled,
  MainAgentTurnViewStatusStyled,
  MainAgentTurnViewStyled,
  MainAgentTurnViewUsageStyled,
} from './index.styles'

/** Отображает один обмен с агентом: реплику, шаги выполнения и потоковый ответ. */
const MainAgentTurnViewComponent: React.FC<MainAgentTurnViewProps> = ({
  turn,
}) => {
  const responseText = useMemo(
    () => turn.messages.map((message) => message.text).join('\n\n'),
    [turn.messages],
  )

  return (
    <MainAgentTurnViewStyled>
      {turn.prompt.length > 0 ? (
        <MainAgentTurnViewPromptStyled>
          {turn.prompt}
        </MainAgentTurnViewPromptStyled>
      ) : null}
      {turn.activities.length > 0 ? (
        <MainAgentTurnViewActivitiesStyled>
          {turn.activities.map((activity) => (
            <MainAgentTurnViewActivityStyled
              data-status={activity.status}
              key={activity.id}
            >
              <MainAgentTurnViewActivityTitleStyled>
                {activity.title}
              </MainAgentTurnViewActivityTitleStyled>
              {activity.detail !== undefined && activity.detail.length > 0 ? (
                <MainAgentTurnViewActivityDetailStyled>
                  {activity.detail}
                </MainAgentTurnViewActivityDetailStyled>
              ) : null}
            </MainAgentTurnViewActivityStyled>
          ))}
        </MainAgentTurnViewActivitiesStyled>
      ) : null}
      {responseText.length > 0 ? (
        <MainAgentTurnViewResponseStyled>
          <Markdown>{responseText}</Markdown>
        </MainAgentTurnViewResponseStyled>
      ) : null}
      {turn.usage !== undefined ? (
        <MainAgentTurnViewUsageStyled>
          <TokenUsage content={{ kind: 'turn', usage: turn.usage }} />
        </MainAgentTurnViewUsageStyled>
      ) : null}
      {turn.status === 'streaming' ? (
        <MainAgentTurnViewStatusStyled aria-live="polite">
          Агент отвечает…
        </MainAgentTurnViewStatusStyled>
      ) : null}
      {turn.status === 'cancelled' ? (
        <MainAgentTurnViewStatusStyled>
          Выполнение остановлено.
        </MainAgentTurnViewStatusStyled>
      ) : null}
      {turn.status === 'failed' && turn.error !== undefined ? (
        <MainAgentTurnViewErrorStyled role="alert">
          {turn.error.code !== undefined ? (
            <MainAgentTurnViewErrorCodeStyled>
              {turn.error.code}
            </MainAgentTurnViewErrorCodeStyled>
          ) : null}
          {turn.error.message}
        </MainAgentTurnViewErrorStyled>
      ) : null}
    </MainAgentTurnViewStyled>
  )
}

/**
 * Отображает один обмен с агентом: реплику, шаги выполнения и потоковый ответ.
 * Ход, который не изменился, не перерисовывается: в потоке ответа на каждый
 * чанк меняется только активный ход, а разбор Markdown — самая дорогая
 * операция кадра.
 */
export const MainAgentTurnView = memo(MainAgentTurnViewComponent)

MainAgentTurnView.displayName = 'MainAgentTurnView'
