import { Send, Settings2, Square } from 'lucide-react'
import type React from 'react'
import type { ChangeEvent, KeyboardEvent } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Button } from '@local-ai/ui-kit'

import { TokenUsage } from '../../TokenUsage'
import { useAgentChat } from '../hooks/useAgentChat'
import type { MainAgentChatProps } from '../interfaces'
import { MainAgentTurnView } from '../Turn'
import {
  MainAgentAppChatActionsStyled,
  MainAgentAppChatAgentStyled,
  MainAgentAppChatComposerStyled,
  MainAgentAppChatEmptyStyled,
  MainAgentAppChatFolderStyled,
  MainAgentAppChatHeaderStyled,
  MainAgentAppChatInputStyled,
  MainAgentAppChatMessagesStyled,
  MainAgentAppChatNameStyled,
  MainAgentAppChatProviderIdStyled,
  MainAgentAppChatStyled,
} from './index.styles'

/** Отображает окно прямого диалога с конкретным агентом через HTTP-поток. */
export const MainAgentAppChat: React.FC<MainAgentChatProps> = ({
  agent,
  onOpenAgents,
}) => {
  const { turns, isStreaming, context, send, stop } = useAgentChat(agent.id)
  const [input, setInput] = useState('')
  const messagesRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = messagesRef.current

    if (container !== null) {
      container.scrollTop = container.scrollHeight
    }
  }, [turns])

  /** Обновляет текст сообщения в поле ввода. */
  const handleInputChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>): void => {
      setInput(event.target.value)
    },
    [],
  )

  /** Отправляет подготовленное сообщение и очищает поле ввода. */
  const handleSend = useCallback((): void => {
    const message = input.trim()

    if (message.length === 0 || isStreaming) {
      return
    }

    send(message)
    setInput('')
  }, [input, isStreaming, send])

  /** Отправляет отдельную команду отмены активного вызова. */
  const handleStop = useCallback((): void => {
    stop()
  }, [stop])

  /** Отправляет сообщение по Enter и оставляет Shift+Enter для переноса строки. */
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>): void => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        handleSend()
      }
    },
    [handleSend],
  )

  return (
    <MainAgentAppChatStyled>
      <MainAgentAppChatHeaderStyled>
        <MainAgentAppChatAgentStyled>
          <MainAgentAppChatNameStyled>{agent.name}</MainAgentAppChatNameStyled>
          <MainAgentAppChatFolderStyled>
            Конфигурация: {agent.configName}
          </MainAgentAppChatFolderStyled>
          <MainAgentAppChatProviderIdStyled>
            {agent.id}
          </MainAgentAppChatProviderIdStyled>
        </MainAgentAppChatAgentStyled>
        <MainAgentAppChatActionsStyled>
          {context !== undefined ? (
            <TokenUsage content={{ kind: 'context', context }} />
          ) : null}
          <Button
            icon={<Settings2 aria-hidden="true" />}
            onPress={onOpenAgents}
            size="small"
            variant="ghost"
          >
            Агенты
          </Button>
        </MainAgentAppChatActionsStyled>
      </MainAgentAppChatHeaderStyled>
      <MainAgentAppChatMessagesStyled
        aria-label="Переписка с агентом"
        ref={messagesRef}
        role="log"
      >
        {turns.length === 0 ? (
          <MainAgentAppChatEmptyStyled>
            Напишите сообщение. Ответ появится здесь по мере выполнения, а
            следующий запрос продолжит тот же тред.
          </MainAgentAppChatEmptyStyled>
        ) : (
          turns.map((turn) => <MainAgentTurnView key={turn.id} turn={turn} />)
        )}
      </MainAgentAppChatMessagesStyled>
      <MainAgentAppChatComposerStyled>
        <MainAgentAppChatInputStyled
          aria-label="Сообщение агенту"
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder="Сообщение агенту… (Enter — отправить)"
          rows={2}
          value={input}
        />
        {isStreaming ? (
          <Button
            icon={<Square aria-hidden="true" />}
            onPress={handleStop}
            variant="danger"
          >
            Остановить
          </Button>
        ) : (
          <Button
            icon={<Send aria-hidden="true" />}
            isDisabled={input.trim().length === 0}
            onPress={handleSend}
            variant="primary"
          >
            Отправить
          </Button>
        )}
      </MainAgentAppChatComposerStyled>
    </MainAgentAppChatStyled>
  )
}
