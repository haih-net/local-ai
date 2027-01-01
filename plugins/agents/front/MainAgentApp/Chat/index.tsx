import { ScrollText } from 'lucide-react'
import type React from 'react'
import { useCallback } from 'react'

import { openSystemApp } from '@local-ai/plugin-contracts/front'
import { Button } from '@local-ai/ui-kit'

import { TokenUsage } from '../../TokenUsage'
import { useAgentChat } from '../hooks/useAgentChat'
import type { MainAgentChatProps } from '../interfaces'
import { MainAgentTurnView } from '../Turn'
import { MainAgentAppChatAgentMenu } from './AgentMenu'
import { MainAgentAppChatComposer } from './Composer'
import { MainAgentAppChatDebugRequests } from './DebugRequests'
import { MainAgentAppChatScrollDown } from './ScrollDown'
import { useChatAutoScroll } from './hooks/useChatAutoScroll'
import {
  MainAgentAppChatActionsStyled,
  MainAgentAppChatAgentStyled,
  MainAgentAppChatDebugBarStyled,
  MainAgentAppChatEmptyStyled,
  MainAgentAppChatHeaderStyled,
  MainAgentAppChatHistoryErrorStyled,
  MainAgentAppChatHistoryErrorTextStyled,
  MainAgentAppChatHistoryWarningStyled,
  MainAgentAppChatHistoryWarningTextStyled,
  MainAgentAppChatMessagesAreaStyled,
  MainAgentAppChatMessagesStyled,
  MainAgentAppChatNameStyled,
  MainAgentAppChatStateStyled,
  MainAgentAppChatStyled,
} from './index.styles'

/** Отображает окно прямого диалога с конкретным агентом через HTTP-поток. */
export const MainAgentAppChat: React.FC<MainAgentChatProps> = ({
  agent,
  sessionId,
  newDialogId,
}) => {
  const {
    turns,
    isStreaming,
    context,
    history,
    debugRequests,
    retryHistory,
    send,
    sessionId: activeSessionId,
    setDebugRequests,
    stop,
  } = useAgentChat(agent.id, sessionId, newDialogId)

  const hasDialog = activeSessionId !== undefined
  const {
    containerRef,
    isAwayFromBottom,
    handleScroll,
    handleMouseEnter,
    handleMouseLeave,
    scrollToBottom,
  } = useChatAutoScroll({ content: turns, resetKey: activeSessionId })

  /** Открывает окно «Запросы к модели» для текущего диалога. */
  const handleOpenRequestViewer = useCallback((): void => {
    openSystemApp('model-requests', {
      agentId: agent.id,
      ...(activeSessionId === undefined ? {} : { sessionId: activeSessionId }),
    })
  }, [activeSessionId, agent.id])

  const isHistoryReady = history.status === 'ready'

  return (
    <MainAgentAppChatStyled>
      <MainAgentAppChatHeaderStyled>
        <MainAgentAppChatAgentStyled>
          <MainAgentAppChatNameStyled>{agent.name}</MainAgentAppChatNameStyled>
        </MainAgentAppChatAgentStyled>
        <MainAgentAppChatActionsStyled>
          {context !== undefined ? (
            <TokenUsage content={{ kind: 'context', context }} />
          ) : null}
          <MainAgentAppChatAgentMenu agent={agent} />
        </MainAgentAppChatActionsStyled>
      </MainAgentAppChatHeaderStyled>
      <MainAgentAppChatDebugBarStyled>
        <MainAgentAppChatDebugRequests
          enabled={debugRequests}
          onToggle={setDebugRequests}
        />
        <Button
          icon={<ScrollText aria-hidden="true" />}
          onPress={handleOpenRequestViewer}
          size="small"
          variant="ghost"
        >
          Запрос к модели
        </Button>
      </MainAgentAppChatDebugBarStyled>
      <MainAgentAppChatMessagesAreaStyled>
        <MainAgentAppChatMessagesStyled
          aria-label="Переписка с агентом"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onScroll={handleScroll}
          ref={containerRef}
          role="log"
        >
          {history.status === 'loading' && turns.length === 0 ? (
            <MainAgentAppChatStateStyled role="status">
              Загрузка истории диалога…
            </MainAgentAppChatStateStyled>
          ) : null}
          {history.status === 'error' ? (
            <MainAgentAppChatHistoryErrorStyled role="alert">
              <MainAgentAppChatHistoryErrorTextStyled>
                {history.message}
              </MainAgentAppChatHistoryErrorTextStyled>
              <Button onPress={retryHistory} size="small">
                Повторить
              </Button>
            </MainAgentAppChatHistoryErrorStyled>
          ) : null}
          {history.status === 'ready' &&
          history.warning !== undefined &&
          history.warning.length > 0 ? (
            <MainAgentAppChatHistoryWarningStyled role="status">
              <MainAgentAppChatHistoryWarningTextStyled>
                {history.warning}
              </MainAgentAppChatHistoryWarningTextStyled>
              <Button onPress={retryHistory} size="small">
                Повторить
              </Button>
            </MainAgentAppChatHistoryWarningStyled>
          ) : null}
          {isHistoryReady && turns.length === 0 ? (
            <MainAgentAppChatEmptyStyled>
              {hasDialog
                ? 'В этом диалоге пока нет сообщений. Напишите сообщение — оно продолжит этот тред.'
                : 'Напишите сообщение. Ответ появится здесь по мере выполнения, а следующий запрос продолжит тот же тред.'}
            </MainAgentAppChatEmptyStyled>
          ) : null}
          {turns.map((turn) => (
            <MainAgentTurnView key={turn.id} turn={turn} />
          ))}
        </MainAgentAppChatMessagesStyled>
        {isAwayFromBottom ? (
          <MainAgentAppChatScrollDown onPress={scrollToBottom} />
        ) : null}
      </MainAgentAppChatMessagesAreaStyled>
      <MainAgentAppChatComposer
        isDisabled={!isHistoryReady}
        isStreaming={isStreaming}
        onSend={send}
        onStop={stop}
      />
    </MainAgentAppChatStyled>
  )
}
