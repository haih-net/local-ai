import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'
import { useState } from 'react'

import { Checkbox } from '.'

const meta = {
  title: 'Компоненты/Флажок',
  component: Checkbox,
  args: {
    children: 'Отладка запросов',
    isSelected: false,
    onChange: () => undefined,
  },
} satisfies Meta<typeof Checkbox>

/** Обёртка для интерактивного сценария переключения флажка. */
const CheckboxPlayground: React.FC = () => {
  const [isSelected, setIsSelected] = useState(false)

  return (
    <Checkbox isSelected={isSelected} onChange={setIsSelected}>
      Отладка запросов
    </Checkbox>
  )
}

/** Выключенный флажок с подписью. */
export const Выключен: StoryObj<typeof meta> = {}

/** Отмеченный флажок с галочкой. */
export const Отмечен: StoryObj<typeof meta> = {
  args: { isSelected: true },
}

/** Недоступный флажок не реагирует на клики. */
export const Недоступен: StoryObj<typeof meta> = {
  args: { isDisabled: true, isSelected: true },
}

/** Сценарий переключения флажка пользователем. */
export const Переключение: StoryObj<typeof meta> = {
  render: () => <CheckboxPlayground />,
}

export default meta
