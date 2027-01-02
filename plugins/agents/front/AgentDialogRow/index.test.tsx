import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { AgentDialogSummary } from '../api/contracts'
import { AgentDialogRow } from '.'

const dialog: AgentDialogSummary = {
  id: 'dialog-1',
  agentId: 'agent-main',
  title: 'Настройка плагинов ядра',
  preview: 'Проверь сборку и расскажи об ошибках',
  createdAt: '2026-12-20T10:00:00',
  updatedAt: '2026-12-28T09:00:00',
  tokensUsed: 18400,
}

const longPreview =
  'Сделай разбор первичного запуска: что попадает в контекст модели, какие инструменты доступны и как отключить лишнее. '.repeat(
    4,
  )

describe('AgentDialogRow', () => {
  it('показывает название, превью и дату обновления диалога', () => {
    render(<AgentDialogRow dialog={dialog} onOpen={vi.fn()} />)

    expect(screen.getByText('Настройка плагинов ядра')).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Проверь сборку и расскажи об ошибках',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Обновлён: 28.12.2026, 09:00')).toBeInTheDocument()
    expect(screen.queryByText(/Токены:/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Создан:/)).not.toBeInTheDocument()
  })

  it('показывает первым сообщением диалог без названия', () => {
    render(
      <AgentDialogRow dialog={{ ...dialog, title: null }} onOpen={vi.fn()} />,
    )

    expect(
      screen.getByRole('button', {
        name: 'Проверь сборку и расскажи об ошибках',
      }),
    ).toBeInTheDocument()
  })

  it('показывает заглушку, когда у диалога нет ни названия, ни превью', () => {
    render(
      <AgentDialogRow
        dialog={{ ...dialog, title: null, preview: '   ' }}
        onOpen={vi.fn()}
      />,
    )

    expect(
      screen.getByRole('button', { name: 'Диалог без названия' }),
    ).toBeInTheDocument()
  })

  it('добавляет имя агента, дату создания и токены по флагам строки треда', () => {
    render(
      <AgentDialogRow
        agentName="Первый агент"
        dialog={dialog}
        onOpen={vi.fn()}
        showCreatedAt
        showTokens
      />,
    )

    expect(screen.getByText('Первый агент')).toBeInTheDocument()
    expect(screen.getByText('Создан: 20.12.2026, 10:00')).toBeInTheDocument()
    expect(screen.getByText('Токены: 18 400')).toBeInTheDocument()
  })

  it('сворачивает длинное превью до 200 символов и раскрывает по кнопке', async () => {
    const user = userEvent.setup()

    render(
      <AgentDialogRow
        dialog={{ ...dialog, title: null, preview: longPreview }}
        onOpen={vi.fn()}
      />,
    )

    expect(
      screen.getByText(`${longPreview.slice(0, 200)}…`),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Показать полностью' }))

    expect(
      screen.getByRole('button', { name: longPreview.trim() }),
    ).toBeInTheDocument()
  })

  it('открывает диалог по нажатию на его текст', async () => {
    const onOpen = vi.fn()
    const user = userEvent.setup()

    render(<AgentDialogRow dialog={dialog} onOpen={onOpen} />)

    await user.click(
      screen.getByRole('button', {
        name: 'Проверь сборку и расскажи об ошибках',
      }),
    )

    expect(onOpen).toHaveBeenCalledWith(dialog)
  })
})
