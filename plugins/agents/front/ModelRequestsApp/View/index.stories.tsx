import type { Meta, StoryObj } from '@storybook/react-vite'

import type { AgentInferenceRequest } from '../../api/contracts'
import { MOCK_MODEL_REQUEST_BODY } from '../mockRequest'
import { ModelRequestsAppView } from '.'

/** Урезанный пример второго запроса: короткое тело другого вызова. */
const shortRequestBody = JSON.stringify(
  {
    model: 'deepseek/deepseek-v4.1-flash-1214',
    stream: true,
    input: [
      {
        type: 'message',
        role: 'user',
        content: [{ type: 'input_text', text: 'Привет' }],
      },
    ],
  },
  null,
  2,
)

const requests: readonly AgentInferenceRequest[] = [
  {
    id: 'inference-1',
    traceId: 'trace-01',
    createdAt: '2026-12-28T10:00:00.000Z',
    body: shortRequestBody,
    turnId: 'turn-1',
    attempt: 1,
  },
  {
    id: 'inference-2',
    traceId: 'trace-02',
    createdAt: '2026-12-28T10:00:05.000Z',
    body: MOCK_MODEL_REQUEST_BODY,
    turnId: 'turn-1',
    attempt: 2,
  },
]

const meta = {
  title: 'Агенты/ИИ-Агент/Запросы к модели/Окно',
  component: ModelRequestsAppView,
  args: {
    agentId: 'agent-main',
    dialogId: '01a2be18-ddbe-7bc0-a2a8-b9f1a555a075',
    state: { status: 'ready', requests },
    onRetry: () => undefined,
  },
} satisfies Meta<typeof ModelRequestsAppView>

/** Список запросов диалога: по умолчанию выбран последний запрос в читабельном виде. */
export const СписокЗапросов: StoryObj<typeof meta> = {}

/** Состояние загрузки списка запросов. */
export const Загрузка: StoryObj<typeof meta> = {
  args: { state: { status: 'loading' } },
}

/** Ошибка загрузки с кнопкой «Повторить». */
export const Ошибка: StoryObj<typeof meta> = {
  args: {
    state: {
      status: 'error',
      message: 'Диалог dialog-42 не найден',
    },
  },
}

/** Пустое состояние: запросов нет, подсказка включить отладку и отправить сообщение. */
export const Пусто: StoryObj<typeof meta> = {
  args: { state: { status: 'ready', requests: [] } },
}

/** Новый диалог без треда: запросов ещё нет. */
export const НовыйДиалог: StoryObj<typeof meta> = {
  args: { dialogId: undefined, state: { status: 'ready', requests: [] } },
}

/** Окно открыто не из диалога: подсказка открыть запросы из окна агента. */
export const БезДиалога: StoryObj<typeof meta> = {
  args: { agentId: undefined, dialogId: undefined },
}

export default meta
