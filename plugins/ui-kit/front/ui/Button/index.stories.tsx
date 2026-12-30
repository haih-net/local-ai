import type { Meta, StoryObj } from '@storybook/react-vite'
import { ArrowDown, Plus, Settings } from 'lucide-react'

import { Button } from '.'

const meta = {
  title: 'Компоненты/Кнопка',
  component: Button,
  args: {
    children: 'Открыть настройки',
  },
} satisfies Meta<typeof Button>

/** Кейс кнопки с оформлением по умолчанию. */
export const Default: StoryObj<typeof meta> = {}

/** Кейс основной кнопки с иконкой. */
export const Primary: StoryObj<typeof meta> = {
  args: {
    children: 'Создать',
    icon: <Plus />,
    variant: 'primary',
  },
}

/** Кейс второстепенной кнопки без рамки. */
export const Ghost: StoryObj<typeof meta> = {
  args: {
    children: 'Дополнительно',
    variant: 'ghost',
  },
}

/** Кейс кнопки опасного действия. */
export const Danger: StoryObj<typeof meta> = {
  args: {
    children: 'Удалить',
    variant: 'danger',
  },
}

/** Кейс обычной кнопки с иконкой. */
export const WithIcon: StoryObj<typeof meta> = {
  args: {
    children: 'Настройки',
    icon: <Settings />,
  },
}

/** Кейс недоступной кнопки. */
export const Disabled: StoryObj<typeof meta> = {
  args: {
    children: 'Недоступно',
    isDisabled: true,
  },
}

/** Кейс сравнения всех доступных размеров кнопки. */
export const Sizes: StoryObj<typeof meta> = {
  render: () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <Button size="small">Маленькая</Button>
      <Button size="medium">Обычная</Button>
      <Button size="large">Большая</Button>
    </div>
  ),
}

/** Кейс круглой икон-кнопки без подписи: подпись доступности задаёт `aria-label`. */
export const Round: StoryObj<typeof meta> = {
  args: {
    'aria-label': 'Прокрутить вниз',
    icon: <ArrowDown />,
    isRound: true,
  },
}

/** Кейс сравнения круглых икон-кнопок всех размеров. */
export const RoundSizes: StoryObj<typeof meta> = {
  render: () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <Button
        aria-label="Маленькая"
        icon={<ArrowDown />}
        isRound
        size="small"
      />
      <Button aria-label="Обычная" icon={<ArrowDown />} isRound />
      <Button aria-label="Большая" icon={<ArrowDown />} isRound size="large" />
    </div>
  ),
}

export default meta
