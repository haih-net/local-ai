import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'
import { useState } from 'react'

import { Tabs } from '.'

const items = [
  {
    id: 'readable',
    label: 'Читабельно',
    content: 'Текст запроса в читабельном виде.',
  },
  {
    id: 'raw',
    label: 'Сырой JSON',
    content: '{"model":"gpt-5"}',
  },
]

const meta = {
  title: 'Компоненты/Вкладки',
  component: Tabs,
  args: {
    label: 'Вид содержимого',
    items,
  },
} satisfies Meta<typeof Tabs>

/** Обёртка для интерактивного сценария переключения вкладок. */
const TabsPlayground: React.FC = () => {
  const [selectedId, setSelectedId] = useState('readable')

  return (
    <Tabs
      items={items}
      label="Вид содержимого"
      onSelect={setSelectedId}
      selectedId={selectedId}
    />
  )
}

/** Открыта первая вкладка по умолчанию. */
export const ПерваяВкладка: StoryObj<typeof meta> = {}

/** Вкладка, выбранная по умолчанию, открывается сразу. */
export const ВтораяПоУмолчанию: StoryObj<typeof meta> = {
  args: { defaultSelectedId: 'raw' },
}

/** Сценарий переключения вкладок пользователем. */
export const Переключение: StoryObj<typeof meta> = {
  render: () => <TabsPlayground />,
}

export default meta
