import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { TaskManagerStatusView } from '.'

/** Ничего не делает в тестах представления без проверки колбэка. */
const ignoreOpen = (): void => undefined

describe('TaskManagerStatusView', () => {
  it('показывает нулевые счётчики и не показывает кнопок агентов без активных задач', () => {
    render(
      <TaskManagerStatusView
        onOpen={ignoreOpen}
        summary={{
          agents: [],
          totals: { requests: 0, contextTokens: 0, turns: 0, toolCalls: 0 },
        }}
      />,
    )

    expect(
      screen.getByRole('button', { name: /Выполняется задач: 0/ }),
    ).toHaveTextContent('Задач: 0')
    expect(
      screen.getByRole('button', {
        name: 'Суммарный контекст активных задач: 0',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /активных диалогов/ }),
    ).not.toBeInTheDocument()
  })

  it('показывает отдельную кнопку на агента, диалоги и суммарные показатели', () => {
    render(
      <TaskManagerStatusView
        onOpen={ignoreOpen}
        summary={{
          agents: [
            { agentId: 'agent-1', name: 'Основной агент', activeDialogs: 2 },
            { agentId: 'agent-2', name: 'Второй агент', activeDialogs: 1 },
          ],
          totals: {
            requests: 3,
            contextTokens: 27600,
            turns: 12,
            toolCalls: 34,
          },
        }}
      />,
    )

    expect(
      screen.getByRole('button', { name: /Выполняется задач: 3/ }),
    ).toHaveTextContent('Задач: 3')

    const firstAgent = screen.getByRole('button', {
      name: 'Основной агент: активных диалогов 2. Открыть таск-менеджер',
    })

    expect(firstAgent).toHaveAttribute(
      'title',
      'Основной агент — активных диалогов: 2',
    )
    expect(firstAgent).toHaveTextContent('2')
    expect(
      screen.getByRole('button', {
        name: 'Второй агент: активных диалогов 1. Открыть таск-менеджер',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Суммарный контекст активных задач: 27 600',
      }),
    ).toHaveTextContent('27,6 тыс.')
    expect(
      screen.getByRole('button', { name: 'Суммарные ходы активных задач: 12' }),
    ).toHaveTextContent('12')
    expect(
      screen.getByRole('button', {
        name: 'Суммарные вызовы инструментов активных задач: 34',
      }),
    ).toHaveTextContent('34')
  })

  it('открывает таск-менеджер по клику на задачи, агента и любой показатель', async () => {
    const onOpen = vi.fn()
    const user = userEvent.setup()

    render(
      <TaskManagerStatusView
        onOpen={onOpen}
        summary={{
          agents: [
            { agentId: 'agent-1', name: 'Основной агент', activeDialogs: 2 },
          ],
          totals: {
            requests: 1,
            contextTokens: 1000,
            turns: 1,
            toolCalls: 1,
          },
        }}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: /Выполняется задач: 1/ }),
    )
    await user.click(
      screen.getByRole('button', {
        name: /Основной агент: активных диалогов 2/,
      }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Суммарные ходы активных задач: 1' }),
    )

    expect(onOpen).toHaveBeenCalledTimes(3)
  })
})
