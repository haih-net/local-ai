import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AgentInferenceRequest } from '../../api/contracts'
import type { ModelRequestsState } from '../interfaces'
import { ModelRequestsAppView } from '.'

const requests: readonly AgentInferenceRequest[] = [
  {
    id: 'inference-1',
    traceId: 'trace-01',
    createdAt: '2026-12-28T10:00:00.000Z',
    body: JSON.stringify({ model: 'gpt-5', input: 'первый запрос' }),
    turnId: 'turn-1',
    attempt: 1,
  },
  {
    id: 'inference-2',
    traceId: 'trace-02',
    createdAt: '2026-12-28T10:00:05.000Z',
    body: JSON.stringify({ model: 'gpt-5', input: 'второй запрос' }),
    turnId: 'turn-1',
    attempt: 2,
  },
]

const prettySecondBody = JSON.stringify(
  { model: 'gpt-5', input: 'второй запрос' },
  null,
  2,
)

/** Отображает представление окна с переданным состоянием и наблюдателем повтора. */
const renderView = (
  state: ModelRequestsState = { status: 'ready', requests },
  options?: { readonly dialogId?: string; readonly agentId?: string },
) => {
  const onRetry = vi.fn()

  render(
    <ModelRequestsAppView
      agentId={'agentId' in (options ?? {}) ? options?.agentId : 'agent-main'}
      dialogId={'dialogId' in (options ?? {}) ? options?.dialogId : 'dialog-42'}
      onRetry={onRetry}
      state={state}
    />,
  )

  return { onRetry }
}

describe('ModelRequestsAppView', () => {
  const writeText = vi.fn<() => Promise<void>>()

  beforeEach(() => {
    writeText.mockReset()
    writeText.mockResolvedValue(undefined)
  })

  /** Создаёт пользователя и подменяет буфер обмена после его настройки. */
  const setupUser = () => {
    const user = userEvent.setup()

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    return user
  }

  it('по умолчанию выбирает последний запрос и показывает его в читабельном виде', () => {
    renderView()

    expect(
      screen.getByRole('heading', { name: 'Запрос 2 из 2' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Параметры запроса' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/второй запрос/)).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Читабельно' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('переключает выбранный запрос по строке списка', async () => {
    const user = setupUser()

    renderView()

    await user.click(screen.getByRole('button', { name: /Запрос 1/ }))

    expect(
      screen.getByRole('heading', { name: 'Запрос 1 из 2' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/первый запрос/)).toBeInTheDocument()
  })

  it('показывает сырой JSON выбранного запроса по вкладке', async () => {
    const user = setupUser()

    renderView()

    await user.click(screen.getByRole('tab', { name: 'Сырой JSON' }))

    expect(screen.getByText(/"input": "второй запрос"/)).toBeInTheDocument()
  })

  it('копирует pretty-JSON выбранного запроса в буфер обмена', async () => {
    const user = setupUser()

    renderView()

    await user.click(screen.getByRole('button', { name: 'Копировать' }))

    expect(writeText).toHaveBeenCalledWith(prettySecondBody)
    expect(await screen.findByText('Скопировано')).toBeInTheDocument()
  })

  it('показывает состояние загрузки', () => {
    renderView({ status: 'loading' })

    expect(screen.getByText('Загрузка запросов…')).toBeInTheDocument()
  })

  it('показывает ошибку загрузки и вызывает повтор', async () => {
    const user = setupUser()
    const { onRetry } = renderView({
      status: 'error',
      message: 'Диалог dialog-42 не найден',
    })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Диалог dialog-42 не найден',
    )

    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('показывает пустое состояние, когда запросов нет', () => {
    renderView({ status: 'ready', requests: [] })

    expect(
      screen.getByText(/Включите «Отладку запросов» и отправьте сообщение/),
    ).toBeInTheDocument()
  })

  it('показывает пустое состояние нового диалога без треда', () => {
    renderView({ status: 'ready', requests: [] }, { dialogId: undefined })

    expect(screen.getByText(/новый диалог/)).toBeInTheDocument()
    expect(
      screen.getByText(/Включите «Отладку запросов» и отправьте сообщение/),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Обновить' })).toBeDisabled()
  })

  it('подсказывает открыть запросы из диалога, если окно открыто без параметров', () => {
    renderView({ status: 'ready', requests: [] }, { agentId: undefined })

    expect(
      screen.getByText(/Откройте «Запросы к модели» кнопкой в окне диалога/),
    ).toBeInTheDocument()
  })
})
