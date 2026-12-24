import type { Meta, StoryObj } from '@storybook/react-vite'
import { Bot } from 'lucide-react'
import type React from 'react'
import { useCallback, useState } from 'react'

import { Button } from '@local-ai/ui-kit'
import { Window } from '.'
import type { WindowPosition, WindowSize } from './interfaces'

interface WindowDemoProps {
  initiallyMaximized?: boolean
}

/** Игнорирует закрытие окна в демонстрационном кейсе. */
const ignoreClose = (): void => undefined

/** Демонстрирует интерактивное окно с перемещением, изменением размера и сворачиванием. */
const WindowDemo: React.FC<WindowDemoProps> = ({
  initiallyMaximized = false,
}) => {
  const [maximized, setMaximized] = useState(initiallyMaximized)
  const [minimized, setMinimized] = useState(false)
  const [position, setPosition] = useState<WindowPosition>({ x: 32, y: 28 })
  const [size, setSize] = useState<WindowSize>({ width: 480, height: 320 })

  /** Переключает развёрнутое состояние демонстрационного окна. */
  const handleMaximize = useCallback(() => setMaximized((value) => !value), [])

  /** Сворачивает демонстрационное окно. */
  const handleMinimize = useCallback(() => setMinimized(true), [])

  /** Восстанавливает свёрнутое демонстрационное окно. */
  const handleRestore = useCallback(() => setMinimized(false), [])

  return (
    <div
      style={{
        position: 'relative',
        height: 560,
        overflow: 'hidden',
        borderRadius: 16,
        background: 'var(--local-ai-color-desktop)',
      }}
    >
      <Window
        active
        icon={<Bot />}
        maximized={maximized}
        minimized={minimized}
        onClose={ignoreClose}
        onMaximize={handleMaximize}
        onMinimize={handleMinimize}
        onMove={setPosition}
        onResize={setSize}
        position={position}
        size={size}
        title="Агенты"
      >
        <div style={{ padding: 24 }}>
          <h2 style={{ marginTop: 0 }}>Рабочее окно</h2>
          <p>
            За заголовок можно потянуть окно, за любой край — изменить размер, а
            кнопки справа меняют его состояние.
          </p>
        </div>
      </Window>
      {minimized ? (
        <div style={{ position: 'absolute', right: 24, bottom: 20 }}>
          <Button onPress={handleRestore} variant="primary">
            Восстановить из панели задач
          </Button>
        </div>
      ) : null}
    </div>
  )
}

const meta = {
  title: 'Компоненты/Окно',
  component: WindowDemo,
} satisfies Meta<typeof WindowDemo>

/** Кейс обычного окна: доступны перемещение, изменение размера и все действия заголовка. */
export const Обычное: StoryObj<typeof meta> = {}

/** Кейс развёрнутого окна: заголовок показывает действие восстановления. */
export const Развёрнутое: StoryObj<typeof meta> = {
  args: { initiallyMaximized: true },
}

export default meta
