import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ThreadsAppSortControl } from '.'

describe('ThreadsAppSortControl', () => {
  it('помечает выбранные поле и направление сортировки', () => {
    render(
      <ThreadsAppSortControl
        direction="DESC"
        field="UPDATED_AT"
        onChangeDirection={vi.fn()}
        onChangeField={vi.fn()}
      />,
    )

    expect(
      screen.getByRole('button', { name: 'Дата обновления' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Токены' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByRole('button', { name: 'По убыванию' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(
      screen.getByRole('button', { name: 'По возрастанию' }),
    ).toHaveAttribute('aria-pressed', 'false')
  })

  it('сообщает о смене поля и направления сортировки', async () => {
    const onChangeField = vi.fn()
    const onChangeDirection = vi.fn()
    const user = userEvent.setup()

    render(
      <ThreadsAppSortControl
        direction="DESC"
        field="UPDATED_AT"
        onChangeDirection={onChangeDirection}
        onChangeField={onChangeField}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Название' }))
    await user.click(screen.getByRole('button', { name: 'По возрастанию' }))

    expect(onChangeField).toHaveBeenCalledWith('TITLE')
    expect(onChangeDirection).toHaveBeenCalledWith('ASC')
  })
})
