import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'
import { useCallback } from 'react'

import { Button } from '@local-ai/ui-kit'

import { SnackbarProvider } from '.'
import { useSnackbar } from '../useSnackbar'

const meta = {
  title: 'Агенты/Снекбар',
  component: SnackbarProvider,
  args: {
    children: null,
  },
} satisfies Meta<typeof SnackbarProvider>

/** Показывает кнопки добавления сообщений разных вариантов в очередь снекбара. */
const SnackbarProviderControls: React.FC = () => {
  const snackbar = useSnackbar()

  /** Добавляет сообщение об успехе. */
  const handleSuccess = useCallback((): void => {
    snackbar?.addMessage('Настройки агента сохранены', { variant: 'success' })
  }, [snackbar])

  /** Добавляет сообщение об ошибке. */
  const handleError = useCallback((): void => {
    snackbar?.addMessage('Не удалось сохранить настройки агента', {
      variant: 'error',
    })
  }, [snackbar])

  /** Добавляет предупреждение, которое не скрывается само. */
  const handleWarning = useCallback((): void => {
    snackbar?.addMessage('Проверьте заполнение полей', {
      autoHideDuration: 0,
      variant: 'warning',
    })
  }, [snackbar])

  return (
    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
      <Button onPress={handleSuccess}>Успех</Button>
      <Button onPress={handleError}>Ошибка</Button>
      <Button onPress={handleWarning}>Предупреждение без таймера</Button>
    </div>
  )
}

/** Сценарий: по кнопкам в правом нижнем углу появляются сообщения разных вариантов. */
export const ОчередьУведомлений: StoryObj<typeof meta> = {
  render: () => (
    <SnackbarProvider>
      <SnackbarProviderControls />
    </SnackbarProvider>
  ),
}

export default meta
