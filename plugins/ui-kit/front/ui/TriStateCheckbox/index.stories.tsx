import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'
import { useState } from 'react'

import { TriStateCheckbox } from '.'

const meta = {
  title: 'Компоненты/Флажок с тремя состояниями',
  component: TriStateCheckbox,
  args: {
    children: 'Командная оболочка',
    defaultValue: false,
    value: undefined,
    onChange: () => undefined,
  },
} satisfies Meta<typeof TriStateCheckbox>

/** Обёртка для интерактивного сценария трёх состояний флажка. */
const TriStateCheckboxPlayground: React.FC = () => {
  const [value, setValue] = useState<boolean | undefined>(undefined)

  return (
    <TriStateCheckbox defaultValue={false} onChange={setValue} value={value}>
      Командная оболочка
    </TriStateCheckbox>
  )
}

/** Не выбрано: приглушённо показано значение по умолчанию. */
export const ПоУмолчанию: StoryObj<typeof meta> = {}

/** Явно включено: яркий флажок с галочкой. */
export const Включено: StoryObj<typeof meta> = {
  args: { value: true },
}

/** Явно выключено: пустой яркий флажок. */
export const Выключено: StoryObj<typeof meta> = {
  args: { value: false },
}

/** Недоступный флажок не реагирует на клики. */
export const Недоступен: StoryObj<typeof meta> = {
  args: { isDisabled: true },
}

/** Сценарий переключения по кругу: по умолчанию, выбрано, снова по умолчанию. */
export const Переключение: StoryObj<typeof meta> = {
  render: () => <TriStateCheckboxPlayground />,
}

export default meta
