import { Send, Square } from 'lucide-react'
import type React from 'react'
import type { ChangeEvent, KeyboardEvent } from 'react'
import { memo, useCallback, useState } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { MainAgentAppChatComposerProps } from '../../interfaces'
import {
  MainAgentAppChatComposerInputStyled,
  MainAgentAppChatComposerStyled,
} from './index.styles'

/**
 * Показывает поле ввода сообщения и кнопку отправки или остановки ответа.
 * Текст живёт в состоянии этого компонента: набор сообщения перерисовывает
 * только строку ввода, а не переписку с шапкой и историей.
 */
const MainAgentAppChatComposerView: React.FC<MainAgentAppChatComposerProps> = ({
  isDisabled,
  isStreaming,
  onSend,
  onStop,
}) => {
  const [input, setInput] = useState('')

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

    if (message.length === 0 || isStreaming || isDisabled) {
      return
    }

    onSend(message)
    setInput('')
  }, [input, isDisabled, isStreaming, onSend])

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

  /** Отправляет отдельную команду отмены активного вызова. */
  const handleStop = useCallback((): void => {
    onStop()
  }, [onStop])

  return (
    <MainAgentAppChatComposerStyled>
      <MainAgentAppChatComposerInputStyled
        aria-label="Сообщение агенту"
        disabled={isDisabled}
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
          isDisabled={isDisabled || input.trim().length === 0}
          onPress={handleSend}
          variant="primary"
        >
          Отправить
        </Button>
      )}
    </MainAgentAppChatComposerStyled>
  )
}

/** Строка ввода сообщения, которая перерисовывается только при наборе текста. */
export const MainAgentAppChatComposer = memo(MainAgentAppChatComposerView)

MainAgentAppChatComposer.displayName = 'MainAgentAppChatComposer'
