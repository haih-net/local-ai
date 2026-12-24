import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { MarkdownEditor } from '.'

/** Заглушка обработчика изменения для кейсов без проверки ввода. */
const noopChange = (): void => undefined

/** Задаёт пустую геометрию выделению, которого нет в jsdom. */
const stubRangeGeometry = (): void => {
  Range.prototype.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      toJSON: () => ({}),
    }) as DOMRect
}

describe('MarkdownEditor', () => {
  beforeEach(() => {
    stubRangeGeometry()
  })

  it('показывает исходный Markdown размеченным документом', () => {
    const { container } = render(
      <MarkdownEditor
        value={'# Заголовок\n\nТекст с **выделением**.\n\n- первый\n- второй'}
        onChange={noopChange}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'Заголовок' }),
    ).toBeInTheDocument()
    expect(screen.getByText('выделением').tagName).toBe('STRONG')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(container.querySelector('.content')).toHaveAttribute(
      'contenteditable',
      'true',
    )
  })

  it('выводит формулы KaTeX из mathPlugin', () => {
    const { container } = render(
      <MarkdownEditor
        value={'Строка $E = mc^2$\n\n$$\n\\sum_{i=1}^{n} i\n$$'}
        onChange={noopChange}
      />,
    )

    expect(container.querySelector('.content .katex')).toBeTruthy()
    expect(container.querySelector('.content .katex-display')).toBeTruthy()
  })

  it('показывает панель действий с русскими подписями', () => {
    render(<MarkdownEditor value="" onChange={noopChange} />)

    expect(screen.getByRole('toolbar')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Вставить таблицу' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Вставить изображение' }),
    ).toBeInTheDocument()
  })

  it('передаёт изменённый Markdown в onChange', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    const { container } = render(
      <MarkdownEditor value="Исходный текст" onChange={onChange} />,
    )

    const content = container.querySelector<HTMLElement>('.content')

    if (content === null) {
      throw new Error('Редактируемая область не найдена')
    }

    await user.click(content)
    await user.keyboard('!')

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0]?.[0]).toContain('!')
  })
})
