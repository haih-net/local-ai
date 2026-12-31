import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Markdown } from '.'

vi.mock('katex/dist/katex.min.css?url', () => ({
  default: '/assets/katex.min.css',
}))

describe('Markdown', () => {
  it('не выводит пустой документ', () => {
    const { container } = render(<Markdown>{null}</Markdown>)

    expect(container).toBeEmptyDOMElement()
  })

  it('рендерит заголовки, выделение, списки и таблицы GFM', () => {
    const content = [
      '## Итог',
      '',
      'Текст с **выделением** и ~~зачёркнутым~~.',
      '',
      '- первый',
      '- второй',
      '',
      '| Ключ | Значение |',
      '| --- | --- |',
      '| a | 1 |',
    ].join('\n')

    render(<Markdown>{content}</Markdown>)

    expect(screen.getByRole('heading', { name: 'Итог' })).toBeInTheDocument()
    expect(screen.getByText('выделением').tagName).toBe('STRONG')
    expect(screen.getByText('зачёркнутым').tagName).toBe('DEL')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '1' })).toBeInTheDocument()
  })

  it('подсвечивает блок кода с указанным языком', () => {
    const { container } = render(
      <Markdown>{'```ts\nconst value = 1\n```'}</Markdown>,
    )

    expect(container.querySelector('pre code.language-ts')).toBeTruthy()
    expect(container.querySelector('.token.keyword')).toBeTruthy()
  })

  it('рендерит формулы KaTeX в строке и блоком', () => {
    const { container } = render(
      <Markdown>
        {'Формула $E = mc^2$ и блок:\n\n$$\n\\sum_{i=1}^{n} i\n$$'}
      </Markdown>,
    )

    expect(container.querySelector('.katex')).toBeTruthy()
    expect(container.querySelector('.katex-display')).toBeTruthy()
    expect(
      document.querySelector('link[rel="stylesheet"]')?.getAttribute('href'),
    ).toBe('/assets/katex.min.css')
  })

  it('открывает внешние ссылки в новой вкладке, а внутренние — в текущем окне', () => {
    render(
      <Markdown>
        {
          '[сайт](https://example.com) [раздел](/settings) [телефон](tel:+79991234567)'
        }
      </Markdown>,
    )

    const external = screen.getByRole('link', { name: 'сайт' })
    expect(external).toHaveAttribute('target', '_blank')
    expect(external).toHaveAttribute('rel', 'noreferrer')

    expect(screen.getByRole('link', { name: 'раздел' })).not.toHaveAttribute(
      'target',
    )
    expect(screen.getByRole('link', { name: 'телефон' })).toHaveAttribute(
      'href',
      'tel:+79991234567',
    )
  })

  it('заменяет сохранённую картинку адресом уменьшенной копии', () => {
    render(
      <Markdown>{'![Кот](/images/generated/2026/12/31/cat.png)'}</Markdown>,
    )

    const image = screen.getByRole('img', { name: 'Кот' })
    expect(image).toHaveAttribute(
      'src',
      '/images/resized/middle/2026/12/31/cat.png',
    )
    expect(image).toHaveAttribute('loading', 'lazy')
  })

  it('учитывает запрошенный размер копии и не трогает внешние картинки', () => {
    render(
      <Markdown>
        {
          '![Крупно](/images/generated/2026/12/31/cat.png?size=big) ![Лого](https://example.com/logo.png)'
        }
      </Markdown>,
    )

    expect(screen.getByRole('img', { name: 'Крупно' })).toHaveAttribute(
      'src',
      '/images/resized/big/2026/12/31/cat.png',
    )
    expect(screen.getByRole('img', { name: 'Лого' })).toHaveAttribute(
      'src',
      'https://example.com/logo.png',
    )
  })

  it('рендерит HTML-разметку из ответа', () => {
    render(<Markdown>{'<span data-id="1">метка</span>'}</Markdown>)

    expect(document.querySelector('span[data-id="1"]')).toHaveTextContent(
      'метка',
    )
  })
})
