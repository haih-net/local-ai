import type { Meta, StoryObj } from '@storybook/react-vite'

import { Snackbar } from '.'

const meta = {
  title: 'Компоненты/Снекбар',
  component: Snackbar,
  args: {
    message: 'Настройки агента сохранены',
    variant: 'success',
    onDismiss: () => undefined,
  },
} satisfies Meta<typeof Snackbar>

/** Успешное действие: сообщение с акцентной полосой слева. */
export const Успех: StoryObj<typeof meta> = {}

/** Нейтральное информационное сообщение. */
export const Информация: StoryObj<typeof meta> = {
  args: {
    message: 'Загрузка моделей провайдера…',
    variant: 'info',
  },
}

/** Предупреждение: сообщение показывается с ролью alert. */
export const Предупреждение: StoryObj<typeof meta> = {
  args: {
    message: 'Поле model будет перезаписано при сохранении',
    variant: 'warning',
  },
}

/** Ошибка: сообщение показывается с ролью alert. */
export const Ошибка: StoryObj<typeof meta> = {
  args: {
    message: 'Не удалось сохранить настройки агента',
    variant: 'error',
  },
}

/** Без обработчика закрытия кнопка закрытия не показывается. */
export const БезКнопкиЗакрытия: StoryObj<typeof meta> = {
  args: {
    onDismiss: undefined,
  },
}

export default meta
