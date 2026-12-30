import type { Meta, StoryObj } from '@storybook/react-vite'
import { Bot, Info, Settings } from 'lucide-react'
import type React from 'react'

import { DockButton } from './Button'
import { Dock } from '.'

/** Показывает док с иконками приложений в разных состояниях запуска. */
const DockPreview: React.FC = () => (
  <div
    style={{
      display: 'flex',
      height: 220,
      overflow: 'hidden',
      borderRadius: 12,
      background: 'var(--local-ai-color-desktop)',
    }}
  >
    <Dock label="Приложения">
      <DockButton
        active
        icon={<Settings aria-hidden="true" />}
        label="Настройки"
        running
      />
      <DockButton icon={<Bot aria-hidden="true" />} label="ИИ-Агент" />
      <DockButton
        icon={<Info aria-hidden="true" />}
        label="О системе"
        running
      />
    </Dock>
  </div>
)

const meta = {
  title: 'Компоненты/Док',
  component: DockPreview,
} satisfies Meta<typeof DockPreview>

/** Кейс дока с активным, запущенным и закрытым приложениями. */
export const ИконкиПриложений: StoryObj<typeof meta> = {}

export default meta
