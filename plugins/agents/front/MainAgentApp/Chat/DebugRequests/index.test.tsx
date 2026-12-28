import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

import { MainAgentAppChatDebugRequests } from '.'

describe('MainAgentAppChatDebugRequests', () => {
  it('показывает текущее состояние флажка и передаёт переключение', async () => {
    const onToggle = vi.fn()
    const user = userEvent.setup()

    render(
      <MainAgentAppChatDebugRequests enabled={false} onToggle={onToggle} />,
    )

    const checkbox = screen.getByRole('checkbox', {
      name: 'Отладка запросов',
    })

    expect(checkbox).not.toBeChecked()
    expect(
      screen.getByRole('button', { name: 'Подсказка об отладке запросов' }),
    ).toBeInTheDocument()

    await user.click(checkbox)

    expect(onToggle).toHaveBeenCalledWith(true)
  })

  it('раскрывает подсказку о записи запросов и закрывает её по Escape', async () => {
    const user = userEvent.setup()

    render(<MainAgentAppChatDebugRequests enabled={false} onToggle={vi.fn()} />)

    await user.click(
      screen.getByRole('button', { name: 'Подсказка об отладке запросов' }),
    )

    const help = screen.getByRole('dialog', {
      name: 'Подсказка об отладке запросов',
    })

    expect(help).toHaveTextContent('AGENTS.md')
    expect(help).toHaveTextContent('пока включена галочка')
    expect(help).toHaveTextContent('с первого сообщения')
    expect(help).toHaveTextContent('Состояние не сохраняется')
    expect(help).toHaveTextContent('<CODEX_HOME агента>/rollout-traces')
    expect(help).toHaveTextContent('приватные данные')
    expect(help).toHaveTextContent('уже записанные бандлы не удаляет')

    await user.keyboard('{Escape}')

    expect(
      screen.queryByRole('dialog', { name: 'Подсказка об отладке запросов' }),
    ).not.toBeInTheDocument()
  })
})
