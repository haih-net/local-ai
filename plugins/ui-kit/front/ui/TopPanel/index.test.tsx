import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { TopPanel } from '.'

describe('TopPanel', () => {
  it('раскладывает начало, основное содержимое и правый блок по областям панели', () => {
    render(
      <TopPanel start={<span>Пуск</span>} trailing={<span>12:30</span>}>
        <span>Задач: 2</span>
      </TopPanel>,
    )

    const panel = screen.getByRole('banner', { name: 'Системная панель' })
    expect(within(panel).getByText('Пуск')).toBeInTheDocument()
    expect(within(panel).getByText('Задач: 2')).toBeInTheDocument()
    expect(within(panel).getByText('12:30')).toBeInTheDocument()
  })

  it('позволяет задать доступное имя панели', () => {
    render(<TopPanel label="Панель системы" />)

    expect(
      screen.getByRole('banner', { name: 'Панель системы' }),
    ).toBeInTheDocument()
  })
})
