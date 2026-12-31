import type { Meta, StoryObj } from '@storybook/react-vite'

import { Markdown } from '.'

const meta = {
  title: 'Компоненты/Markdown',
  component: Markdown,
  args: {
    children: '# Заголовок\n\nТекст с **выделением** и `кодом`.',
  },
} satisfies Meta<typeof Markdown>

export default meta
type Story = StoryObj<typeof meta>

/** Кейс базовой разметки: заголовки, абзацы, выделение и списки. */
export const Default: Story = {
  args: {
    children: [
      '# Итог',
      '',
      'Текст с **выделением**, *курсивом* и `кодом`.',
      '',
      '- первый пункт',
      '- второй пункт',
      '  - вложенный пункт',
      '',
      '> Цитата с пояснением.',
    ].join('\n'),
  },
}

/** Кейс таблицы и списка задач GFM. */
export const Table: Story = {
  args: {
    children: [
      '| Ключ | Значение |',
      '| --- | --- |',
      '| provider | core-codex |',
      '',
      '- [x] проверено',
      '- [ ] осталось',
    ].join('\n'),
  },
}

/** Кейс блока кода с подсветкой синтаксиса. */
export const Code: Story = {
  args: {
    children: '```ts\nconst answer: number = 42\n```',
  },
}

/** Кейс формул KaTeX в строке и отдельным блоком. */
export const Math: Story = {
  args: {
    children:
      'Формула $E = mc^2$.\n\n$$\n\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}\n$$',
  },
}

/** Кейс пустого значения: документ не отображается. */
export const Empty: Story = {
  args: {
    children: null,
  },
}

/** Кейс картинки из генерации: адрес заменяется копией среднего размера. */
export const Image: Story = {
  args: {
    children: '![Кот в снегу](/images/generated/2026/12/31/cat.png)',
  },
}
