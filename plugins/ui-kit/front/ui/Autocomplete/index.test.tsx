import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type React from 'react'
import { useCallback, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import type { AutocompleteOption } from './interfaces'
import { Autocomplete } from '.'

const options: readonly AutocompleteOption[] = [
  { value: 'deepseek/deepseek-v4', label: 'DeepSeek V4', description: '256k' },
  { value: 'openai/gpt-5', label: 'GPT-5', description: '200k' },
  { value: 'openai/gpt-4.1', label: 'GPT-4.1', description: '128k' },
]

interface HarnessProps {
  readonly onChange?: (value: string | undefined) => void
}

/** Управляет выбранным значением автокомплита, как форма. */
const Harness: React.FC<HarnessProps> = ({ onChange }) => {
  const [value, setValue] = useState<string>()

  /** Обновляет выбранное значение и сообщает о нём тесту. */
  const handleChange = useCallback(
    (next: string | undefined): void => {
      setValue(next)
      onChange?.(next)
    },
    [onChange],
  )

  return (
    <Autocomplete
      label="Модель"
      onChange={handleChange}
      options={options}
      placeholder="Начните вводить модель"
      value={value}
    />
  )
}

describe('Autocomplete', () => {
  it('фильтрует варианты по поисковой строке и выбирает модель кликом', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<Harness onChange={onChange} />)

    const input = screen.getByRole('combobox', { name: 'Модель' })
    await user.click(input)
    expect(screen.getAllByRole('option')).toHaveLength(3)

    await user.type(input, 'gpt-4')
    expect(screen.getAllByRole('option')).toHaveLength(1)
    expect(screen.getByRole('option', { name: /GPT-4\.1/ })).toBeInTheDocument()

    await user.click(screen.getByRole('option', { name: /GPT-4\.1/ }))

    expect(onChange).toHaveBeenCalledWith('openai/gpt-4.1')
    expect(input).toHaveValue('GPT-4.1')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('выбирает вариант с клавиатуры и закрывает список по Escape', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<Harness onChange={onChange} />)

    const input = screen.getByRole('combobox', { name: 'Модель' })
    await user.click(input)
    await user.keyboard('{ArrowDown}{Enter}')

    expect(onChange).toHaveBeenCalledWith('openai/gpt-5')
    expect(input).toHaveValue('GPT-5')

    await user.click(input)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('очищает выбранное значение отдельной кнопкой', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<Harness onChange={onChange} />)

    const input = screen.getByRole('combobox', { name: 'Модель' })
    await user.click(input)
    await user.click(screen.getByRole('option', { name: /DeepSeek V4/ }))
    expect(input).toHaveValue('DeepSeek V4')

    await user.click(screen.getByRole('button', { name: 'Очистить выбор' }))

    expect(onChange).toHaveBeenLastCalledWith(undefined)
    expect(input).toHaveValue('')
  })
})
