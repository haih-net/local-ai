import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'
import { useCallback, useState } from 'react'

import { Button } from '@local-ai/ui-kit'

import { MainAgentAppChatScrollDown } from '.'
import { useChatAutoScroll } from '../hooks/useChatAutoScroll'

const meta = {
  title: 'Агенты/ИИ-Агент/Кнопка прокрутки вниз',
  component: MainAgentAppChatScrollDown,
  args: {
    onPress: () => undefined,
  },
} satisfies Meta<typeof MainAgentAppChatScrollDown>

/** Исходные сообщения демонстрационной переписки. */
const initialMessages = Array.from(
  { length: 16 },
  (_, index) => `Сообщение переписки №${index + 1}`,
)

/**
 * Демонстрирует поведение автопрокрутки: новое сообщение прокручивает переписку вниз;
 * наведение мыши на зону переписки останавливает следование, уход без прокрутки его
 * возобновляет; прокрутка вверх отключает следование до прокрутки до конца — вручную
 * или круглой кнопкой со стрелкой вниз, которая прокручивает переписку за 0.3 с.
 */
const ScrollDownPlayground: React.FC = () => {
  const [messages, setMessages] = useState<readonly string[]>(initialMessages)
  const {
    containerRef,
    isAwayFromBottom,
    handleScroll,
    handleMouseEnter,
    handleMouseLeave,
    scrollToBottom,
  } = useChatAutoScroll({ content: messages, resetKey: 'story' })

  /** Добавляет в переписку новое сообщение, чтобы показать работу автопрокрутки. */
  const handleAppend = useCallback((): void => {
    setMessages((current) => [
      ...current,
      `Сообщение переписки №${current.length + 1}`,
    ])
  }, [])

  return (
    <div style={{ display: 'grid', gap: 8, width: 420 }}>
      <div
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onScroll={handleScroll}
        ref={containerRef}
        style={{
          position: 'relative',
          display: 'flex',
          height: 260,
          flexDirection: 'column',
          gap: 8,
          overflowY: 'auto',
          padding: 12,
          border: '1px solid var(--local-ai-color-border)',
          borderRadius: 'var(--local-ai-radius-medium)',
          background: 'var(--local-ai-color-surface)',
        }}
      >
        {messages.map((message) => (
          <p
            key={message}
            style={{
              margin: 0,
              padding: '0.5rem 0.65rem',
              borderRadius: 'var(--local-ai-radius-small)',
              background: 'var(--local-ai-color-surface-muted)',
              color: 'var(--local-ai-color-text)',
              font: '400 0.86rem/1.4 var(--local-ai-font-sans)',
            }}
          >
            {message}
          </p>
        ))}
        {isAwayFromBottom ? (
          <MainAgentAppChatScrollDown onPress={scrollToBottom} />
        ) : null}
      </div>
      <Button onPress={handleAppend}>Добавить сообщение</Button>
    </div>
  )
}

/** Круглая икон-кнопка со стрелкой вниз в покое. */
export const Кнопка: StoryObj<typeof meta> = {}

/** Сценарий переписки: автопрокрутка, её отключение мышью и возврат по кнопке. */
export const ПрокруткаПереписки: StoryObj<typeof meta> = {
  render: () => <ScrollDownPlayground />,
}

export default meta
