import type { Meta, StoryObj } from '@storybook/react-vite'

import { AgentActivityActionsContext } from '../../ActivityProvider/actionsContext'
import { AgentActivityContext } from '../../ActivityProvider/context'
import type {
  AgentActivityActionsValue,
  AgentActivityContextValue,
} from '../../ActivityProvider/interfaces'
import type { ActivityRequest, ActivityTurn } from '../../activity/interfaces'
import { TaskManagerRequestCard } from '.'

/** Действия карточки: в story они ничего не меняют. */
const activityActions: AgentActivityActionsValue = {
  applyTaskSnapshot: () => undefined,
}

/** Контекст живого потока с пустыми действиями: story показывает только снимок карточки. */
const activityContext: AgentActivityContextValue = {
  ...activityActions,
  requests: [],
  connectionStatus: 'connected',
}

/** Создаёт ход задачи с сообщением агента для story карточки. */
const createTurn = (
  id: string,
  status: ActivityTurn['status'],
  text: string,
  overrides: Partial<ActivityTurn> = {},
): ActivityTurn => ({
  id,
  status,
  startedAt: '2026-12-27T10:00:00.500Z',
  updatedAt: '2026-12-27T10:00:01.500Z',
  items: [
    {
      id: `${id}:message`,
      kind: 'message',
      title: 'Ответ агента',
      text,
      status,
    },
  ],
  log: [],
  ...overrides,
})

/** Создаёт задачу с расходом по двум ходам и контекстом последнего шага. */
const createRequest = (
  overrides: Partial<ActivityRequest> = {},
): ActivityRequest => ({
  key: 'task:task-1',
  source: 'task',
  id: 'task-1',
  taskId: 'task-1',
  agentId: 'agent-1',
  title: 'Проверь журнал',
  prompt: 'Проверь журнал и расскажи об ошибках',
  status: 'running',
  startedAt: '2026-12-27T10:00:00.000Z',
  updatedAt: '2026-12-27T10:00:02.000Z',
  turns: [
    createTurn('turn-1', 'succeeded', 'Журнал прочитан.', {
      usage: {
        inputTokens: 27_600,
        cachedInputTokens: 26_500,
        cacheWriteInputTokens: 0,
        outputTokens: 296,
        reasoningOutputTokens: 160,
        totalTokens: 27_896,
      },
    }),
    createTurn('turn-2', 'running', 'Проверяю ошибки…', {
      usage: {
        inputTokens: 41_200,
        cachedInputTokens: 39_800,
        cacheWriteInputTokens: 1_200,
        outputTokens: 540,
        reasoningOutputTokens: 220,
        totalTokens: 41_740,
      },
    }),
  ],
  log: [],
  lastSequence: 0,
  usage: {
    inputTokens: 68_800,
    cachedInputTokens: 66_300,
    cacheWriteInputTokens: 1_200,
    outputTokens: 836,
    reasoningOutputTokens: 380,
    totalTokens: 69_636,
  },
  context: { tokens: 41_200, window: 122_000, estimated: false },
  ...overrides,
})

const meta = {
  title: 'Агенты/Таск-менеджер/Карточка запроса',
  component: TaskManagerRequestCard,
  decorators: [
    (Story) => (
      <AgentActivityActionsContext.Provider value={activityActions}>
        <AgentActivityContext.Provider value={activityContext}>
          <Story />
        </AgentActivityContext.Provider>
      </AgentActivityActionsContext.Provider>
    ),
  ],
  args: {
    request: createRequest(),
    connectionLost: false,
    agentName: 'Основной агент',
  },
} satisfies Meta<typeof TaskManagerRequestCard>

/** Задача с расходом в шапке (сумма ходов), контекстом и расходом каждого хода. */
export const ЗадачаСРасходом: StoryObj<typeof meta> = {}

/** Контекст без известного окна: в шапке только токены, без процентов. */
export const БезОкна: StoryObj<typeof meta> = {
  args: {
    request: createRequest({
      context: { tokens: 41_200, window: null, estimated: false },
    }),
  },
}

/** Локально оценённый контекст: значение помечено знаком приближения. */
export const Оценка: StoryObj<typeof meta> = {
  args: {
    request: createRequest({
      context: { tokens: 12_400, window: 122_000, estimated: true },
    }),
  },
}

/** Без событий token.usage блоков расхода и контекста нет. */
export const БезДанных: StoryObj<typeof meta> = {
  args: {
    request: createRequest({
      turns: [
        createTurn('turn-1', 'succeeded', 'Журнал прочитан.'),
        createTurn('turn-2', 'running', 'Проверяю ошибки…'),
      ],
      usage: undefined,
      context: undefined,
    }),
  },
}

export default meta
