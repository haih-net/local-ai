import type { AgentActivityEvent } from './contracts'

/** Инкрементальный разбор потока text/event-stream с событиями агента. */
export interface AgentEventSseParser {
  readonly push: (chunk: string) => void
  readonly finish: () => void
}

/** Проверяет, что разобранный JSON описывает живое событие агента. */
const isAgentActivityEvent = (value: unknown): value is AgentActivityEvent => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }

  const record = value as Record<string, unknown>

  return (
    typeof record.sequence === 'number' &&
    typeof record.createdAt === 'string' &&
    typeof record.type === 'string' &&
    (record.source === 'message' || record.source === 'task') &&
    'payload' in record
  )
}

/** Создаёт парсер SSE-кадров, который отдаёт каждое событие агенту-получателю. */
export const createAgentEventSseParser = (
  onEvent: (event: AgentActivityEvent) => void,
): AgentEventSseParser => {
  let buffer = ''
  let dataLines: string[] = []

  /** Склеивает накопленные строки data и передаёт событие обработчику. */
  const dispatch = (): void => {
    if (dataLines.length === 0) {
      return
    }

    const raw = dataLines.join('\n')
    dataLines = []

    const parsed: unknown = JSON.parse(raw)

    if (isAgentActivityEvent(parsed)) {
      onEvent(parsed)
    }
  }

  /** Разбирает одну строку SSE-кадра, не выполняя сетевых действий. */
  const processLine = (line: string): void => {
    if (line.length === 0) {
      dispatch()
      return
    }

    if (line.startsWith(':')) {
      return
    }

    const separator = line.indexOf(':')
    const field = separator === -1 ? line : line.slice(0, separator)
    let value = separator === -1 ? '' : line.slice(separator + 1)

    if (value.startsWith(' ')) {
      value = value.slice(1)
    }

    if (field === 'data') {
      dataLines.push(value)
    }
  }

  return {
    push: (chunk) => {
      buffer += chunk

      let newline = buffer.indexOf('\n')

      while (newline !== -1) {
        const line = buffer.slice(0, newline).replace(/\r$/, '')
        buffer = buffer.slice(newline + 1)
        processLine(line)
        newline = buffer.indexOf('\n')
      }
    },
    finish: () => {
      if (buffer.length > 0) {
        processLine(buffer.replace(/\r$/, ''))
        buffer = ''
      }

      dispatch()
    },
  }
}
