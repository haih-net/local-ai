import type { Meta, StoryObj } from '@storybook/react-vite'

import { ExpandableText } from '.'

const longText =
  'Сделай разбор первичного запуска: что попадает в контекст, какие инструменты доступны и как отключить лишнее. '.repeat(
    4,
  )

const meta = {
  title: 'Интерфейс/Раскрываемый текст',
  component: ExpandableText,
  args: {
    text: longText,
  },
} satisfies Meta<typeof ExpandableText>

/** Длинный текст обрезан и раскрывается кнопкой «Показать полностью». */
export const ДлинныйТекст: StoryObj<typeof meta> = {}

/** Короткий текст показывается целиком без кнопки раскрытия. */
export const КороткийТекст: StoryObj<typeof meta> = {
  args: {
    text: 'Привет! Чем могу помочь?',
  },
}

/** Приглушённый текст превью диалога в списке. */
export const ПриглушённоеПревью: StoryObj<typeof meta> = {
  args: {
    limit: 200,
    tone: 'muted',
  },
}

export default meta
