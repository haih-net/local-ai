import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'
import { useCallback, useState } from 'react'

import { Markdown } from '..'
import { MarkdownEditor } from '.'

const meta = {
  title: 'Компоненты/Редактор Markdown',
  component: MarkdownEditor,
  args: {
    value: '# Заголовок\n\nТекст с **выделением** и `кодом`.',
    onChange: () => undefined,
  },
} satisfies Meta<typeof MarkdownEditor>

export default meta
type Story = StoryObj<typeof meta>

/** Кейс редактора с заголовком, списком и цитатой. */
export const Default: Story = {
  args: {
    value: [
      '# Итог',
      '',
      'Текст с **выделением**, *курсивом* и `кодом`.',
      '',
      '- первый пункт',
      '- второй пункт',
      '',
      '> Цитата с пояснением.',
    ].join('\n'),
  },
}

/** Кейс пустого редактора. */
export const Empty: Story = {
  args: {
    value: '',
  },
}

/** Кейс редактора с формулами KaTeX, блоком кода и таблицей. */
export const WithMathAndCode: Story = {
  args: {
    value: [
      '## Формула',
      '',
      'Строка $E = mc^2$ и блок:',
      '',
      '$$',
      '\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}',
      '$$',
      '',
      '```ts',
      'const answer: number = 42',
      '```',
      '',
      '| Ключ | Значение |',
      '| --- | --- |',
      '| provider | core-codex |',
    ].join('\n'),
  },
}

/** Обёртка интерактивного кейса: редактор и просмотр обновляются вместе. */
const InteractiveMarkdownEditorStory: React.FC = () => {
  const [value, setValue] = useState(
    '# Интерактивный редактор\n\nИзмените текст в редакторе.',
  )

  /** Обновляет значение после ввода в редакторе. */
  const handleChange = useCallback((next: string): void => {
    setValue(next)
  }, [])

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <MarkdownEditor value={value} onChange={handleChange} />
      <Markdown>{value}</Markdown>
    </div>
  )
}

/** Кейс совместной работы редактора и просмотра Markdown. */
export const Interactive: Story = {
  render: () => <InteractiveMarkdownEditorStory />,
}
