import type { Meta, StoryObj } from '@storybook/react-vite'
import { CircleHelp } from 'lucide-react'
import type React from 'react'
import { useState } from 'react'

import { Popover } from '.'

const meta = {
  title: 'Компоненты/Попап',
  component: Popover,
  args: {
    label: 'Подсказка',
    trigger: <CircleHelp aria-hidden="true" />,
    children: 'Краткое пояснение к элементу интерфейса.',
  },
} satisfies Meta<typeof Popover>

/** Обёртка для интерактивного сценария открытия панели по клику. */
const PopoverPlayground: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Popover
      isOpen={isOpen}
      label="Подсказка"
      onOpenChange={setIsOpen}
      trigger={<CircleHelp aria-hidden="true" />}
    >
      Панель открывается по клику и закрывается по клику вне и Escape.
    </Popover>
  )
}

/** Закрытая панель: видна только кнопка-триггер. */
export const Закрытая: StoryObj<typeof meta> = {}

/** Открытая панель с содержимым. */
export const Открытая: StoryObj<typeof meta> = {
  args: { isOpen: true },
}

/** Панель, выровненная по правому краю кнопки-триггера. */
export const ПоПравомуКраю: StoryObj<typeof meta> = {
  args: { isOpen: true, placement: 'bottom-end' },
}

/** Длинная подсказка: панель тянется по содержимому и переносит текст на читаемой ширине. */
export const ДлиннаяПодсказка: StoryObj<typeof meta> = {
  args: {
    isOpen: true,
    children: (
      <span>
        Панель подстраивается под содержимое: короткий текст занимает мало
        места, а длинная подсказка переносится на несколько строк при
        максимальной ширине 22rem и не сжимается до ширины кнопки-триггера.
      </span>
    ),
  },
}

/** Недоступная кнопка-триггер не открывает панель. */
export const Недоступная: StoryObj<typeof meta> = {
  args: { isDisabled: true },
}

/** Сценарий открытия и закрытия панели пользователем. */
export const ОткрытиеПоКлику: StoryObj<typeof meta> = {
  render: () => <PopoverPlayground />,
}

export default meta
