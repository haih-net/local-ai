import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'
import { useCallback } from 'react'

import { Button } from '@local-ai/ui-kit'

import { useTheme } from '../useTheme'

import type { ThemePreference } from './interfaces'

/** Демонстрирует переключение темы и переход к системной настройке. */
const ThemeDemo: React.FC = () => {
  const { preference, resolvedTheme, setPreference } = useTheme()
  const nextPreference: ThemePreference =
    resolvedTheme.id === 'light' ? 'dark' : 'light'

  /** Переключает интерфейс на следующую явную тему. */
  const selectNextTheme = useCallback(
    () => setPreference(nextPreference),
    [nextPreference, setPreference],
  )

  /** Возвращает интерфейс к системной теме. */
  const selectSystemTheme = useCallback(
    () => setPreference('system'),
    [setPreference],
  )

  return (
    <div
      style={{
        display: 'grid',
        minHeight: 360,
        placeItems: 'center',
        padding: 24,
      }}
    >
      <div
        style={{
          display: 'grid',
          maxWidth: 420,
          justifyItems: 'start',
          gap: 16,
        }}
      >
        <h2 style={{ margin: 0 }}>Тема: {resolvedTheme.label}</h2>
        <p style={{ margin: 0, color: 'var(--local-ai-color-text-muted)' }}>
          Настройка «{preference}» меняет CSS-переменные всего дерева и
          сохраняется в localStorage.
        </p>
        <Button onPress={selectNextTheme} variant="primary">
          Включить: {nextPreference === 'dark' ? 'тёмную' : 'светлую'}
        </Button>
        <Button onPress={selectSystemTheme} variant="ghost">
          Использовать системную
        </Button>
      </div>
    </div>
  )
}

const meta = {
  title: 'Компоненты/Тема',
  component: ThemeDemo,
} satisfies Meta<typeof ThemeDemo>

/** Кейс смены явной темы и возврата к системной настройке. */
export const СменаТемы: StoryObj<typeof meta> = {}

export default meta
