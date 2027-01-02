import type { Meta, StoryObj } from '@storybook/react-vite'

import { ThreadsAppSortControl } from '.'

const meta = {
  title: 'Агенты/Треды/Сортировка',
  component: ThreadsAppSortControl,
  args: {
    field: 'UPDATED_AT',
    direction: 'DESC',
    onChangeField: () => undefined,
    onChangeDirection: () => undefined,
  },
} satisfies Meta<typeof ThreadsAppSortControl>

/** Сортировка по умолчанию: дата обновления по убыванию. */
export const ПоУмолчанию: StoryObj<typeof meta> = {}

/** Выбраны токены по возрастанию: выбор уйдёт в запрос явно. */
export const ПоТокенам: StoryObj<typeof meta> = {
  args: {
    field: 'TOKENS_USED',
    direction: 'ASC',
  },
}

export default meta
