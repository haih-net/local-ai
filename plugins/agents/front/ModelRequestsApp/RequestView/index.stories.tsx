import type { Meta, StoryObj } from '@storybook/react-vite'

import { MOCK_MODEL_REQUEST_BODY } from '../mockRequest'
import { ModelRequestsAppRequestView } from '.'

const meta = {
  title: 'Агенты/ИИ-Агент/Запросы к модели/Вид запроса',
  component: ModelRequestsAppRequestView,
  args: {
    body: MOCK_MODEL_REQUEST_BODY,
  },
} satisfies Meta<typeof ModelRequestsAppRequestView>

/** Читабельный вид по умолчанию: инструкции, диалог, инструменты и вызовы разобраны по разделам. */
export const Читабельно: StoryObj<typeof meta> = {}

/** Сырой JSON с переносом длинных строк по ширине окна. */
export const СыройJSON: StoryObj<typeof meta> = {
  args: { defaultMode: 'raw' },
}

/** Тело не является JSON: читабельный вид показывает исходный текст в блоке кода. */
export const НекорректныйJSON: StoryObj<typeof meta> = {
  args: { body: 'не json, а произвольный текст запроса' },
}

export default meta
