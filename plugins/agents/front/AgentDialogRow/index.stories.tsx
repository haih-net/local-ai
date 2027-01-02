import type { Meta, StoryObj } from '@storybook/react-vite'

import type { AgentDialogSummary } from '../api/contracts'
import { AgentDialogRow } from '.'

const dialog: AgentDialogSummary = {
  id: '01a2be18-ddbe-7bc0-a2a8-b9f1a555a075',
  agentId: 'agent-main',
  title: 'Настройка плагинов ядра',
  preview: 'Проверь сборку и расскажи об ошибках после правки манифеста',
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-28T09:00:00.000Z',
  tokensUsed: 18400,
}

const longPreview =
  'Сделай разбор первичного запуска: что попадает в контекст модели, какие инструменты доступны и как отключить лишнее. '.repeat(
    4,
  )

const meta = {
  title: 'Агенты/Строка диалога',
  component: AgentDialogRow,
  args: {
    dialog,
    onOpen: () => undefined,
  },
} satisfies Meta<typeof AgentDialogRow>

/** Диалог в окне «Агенты»: название, превью и дата обновления. */
export const ДиалогАгента: StoryObj<typeof meta> = {}

/** Тред в окне «Треды»: к общей строке добавлены имя агента, дата создания и токены. */
export const ТредСТокенамиИАгентом: StoryObj<typeof meta> = {
  args: {
    agentName: 'Первый агент',
    showCreatedAt: true,
    showTokens: true,
  },
}

/** Диалог без названия: вместо заголовка показано его первое сообщение. */
export const БезНазвания: StoryObj<typeof meta> = {
  args: {
    dialog: {
      ...dialog,
      title: null,
      preview: 'Собери отчёт по треду и приложи ссылки на запросы к модели',
    },
  },
}

/** Длинное превью свёрнуто до 200 символов и раскрывается кнопкой «Показать полностью». */
export const ДлинноеПревью: StoryObj<typeof meta> = {
  args: {
    dialog: {
      ...dialog,
      title: null,
      preview: longPreview,
    },
    showTokens: true,
  },
}

export default meta
