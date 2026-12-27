import type { Meta, StoryObj } from '@storybook/react-vite'

import type { AgentDialogSummary, AgentSummary } from '../../api/contracts'
import { AgentsAppAgentDetails } from '.'

const agent: AgentSummary = {
  id: 'agent-main',
  name: 'Первый агент',
  configId: 'config-main',
  configName: 'Основная конфигурация',
  settings: { instructions: 'Отвечай кратко' },
  createdAt: '2026-12-26T10:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
}

const dialogs: readonly AgentDialogSummary[] = [
  {
    id: 'dialog-fresh',
    title: 'Свежий диалог',
    preview: 'Проверь сборку и расскажи об ошибках',
    createdAt: '2026-12-28T09:00:00.000Z',
    updatedAt: '2026-12-28T09:00:00.000Z',
  },
  {
    id: 'dialog-old',
    title: null,
    preview: 'Обсудили релиз и дальнейшие шаги',
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
  },
]

const meta = {
  title: 'Агенты/Карточка агента',
  component: AgentsAppAgentDetails,
  args: {
    agent,
    dialogsState: { status: 'ready', dialogs },
    onOpenDialog: () => undefined,
    onNewDialog: () => undefined,
    onRetryDialogs: () => undefined,
    onOpenConfig: () => undefined,
    onEdit: () => undefined,
    onDelete: () => undefined,
  },
} satisfies Meta<typeof AgentsAppAgentDetails>

/** Диалоги агента загружены и отсортированы по дате обновления. */
export const ДиалогиЗагружены: StoryObj<typeof meta> = {}

/** Пока идёт запрос списка диалогов агента. */
export const ДиалогиЗагружаются: StoryObj<typeof meta> = {
  args: {
    dialogsState: { status: 'loading' },
  },
}

/** У агента ещё нет ни одного диалога, доступен «Новый диалог». */
export const ДиалоговНет: StoryObj<typeof meta> = {
  args: {
    dialogsState: { status: 'ready', dialogs: [] },
  },
}

/** Ошибка загрузки диалогов и кнопка повтора запроса. */
export const ОшибкаДиалогов: StoryObj<typeof meta> = {
  args: {
    dialogsState: {
      status: 'error',
      message: 'Не удалось получить диалоги агента: Codex недоступен',
    },
  },
}

export default meta
