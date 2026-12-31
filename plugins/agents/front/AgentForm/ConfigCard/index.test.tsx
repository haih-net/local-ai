import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { AgentConfiguration } from '../../api/contracts'
import { AgentFormConfigCard } from '.'

const config: AgentConfiguration = {
  id: 'config-main',
  name: 'Основная конфигурация',
  folder: '.codex',
  configText: '',
  config: { model: 'gpt-5', model_provider: 'polza' },
  issues: [],
  filePath: 'C:\\work\\local-ai\\.codex\\config.toml',
  createdAt: '2026-12-26T10:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
}

describe('AgentFormConfigCard', () => {
  it('показывает название, сводку и расположение конфигурации', () => {
    render(
      <AgentFormConfigCard
        configuration={config}
        onSelect={vi.fn()}
        selected={false}
      />,
    )

    expect(screen.getByText('Основная конфигурация')).toBeDefined()
    expect(screen.getByText(/gpt-5/)).toBeDefined()
    expect(screen.getByText(/\.codex/)).toBeDefined()
  })

  it('помечает выбранную карточку через aria-pressed', () => {
    render(
      <AgentFormConfigCard
        configuration={config}
        onSelect={vi.fn()}
        selected
      />,
    )

    expect(
      screen
        .getByRole('button', { pressed: true })
        .getAttribute('aria-pressed'),
    ).toBe('true')
  })

  it('передаёт id конфигурации при клике', async () => {
    const onSelect = vi.fn()
    render(
      <AgentFormConfigCard
        configuration={config}
        onSelect={onSelect}
        selected={false}
      />,
    )

    await userEvent.click(screen.getByRole('button'))

    expect(onSelect).toHaveBeenCalledWith('config-main')
  })
})
