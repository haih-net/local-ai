import type { Meta, StoryObj } from '@storybook/react-vite'

import type { AgentDialogSummary, AgentSummary } from '../../api/contracts'
import { ThreadsAppView } from '.'

const agents: readonly AgentSummary[] = [
  {
    id: 'agent-main',
    name: 'Первый агент',
    configId: 'config-main',
    configName: 'Основная конфигурация',
    settings: {},
    createdAt: '2026-12-26T10:00:00.000Z',
    updatedAt: '2026-12-26T10:00:00.000Z',
  },
  {
    id: 'agent-local',
    name: 'Локальный агент',
    configId: 'config-local',
    configName: 'Локальная конфигурация',
    settings: {},
    createdAt: '2026-12-27T10:00:00.000Z',
    updatedAt: '2026-12-27T10:00:00.000Z',
  },
]

const threads: readonly AgentDialogSummary[] = [
  {
    id: 'thread-fresh',
    agentId: 'agent-main',
    title: 'Настройка плагинов ядра',
    preview: 'Проверь сборку и расскажи об ошибках',
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-28T09:00:00.000Z',
    tokensUsed: 18400,
  },
  {
    id: 'thread-old',
    agentId: 'agent-local',
    title: null,
    preview: 'Обсудили релиз и дальнейшие шаги',
    createdAt: '2026-12-18T10:00:00.000Z',
    updatedAt: '2026-12-19T12:30:00.000Z',
    tokensUsed: 640,
  },
]

const meta = {
  title: 'Агенты/Треды/Окно',
  component: ThreadsAppView,
  args: {
    agentsState: { status: 'ready', agents },
    selectedAgentId: undefined,
    onSelectAgent: () => undefined,
    onRetryAgents: () => undefined,
    sort: { field: 'UPDATED_AT', direction: 'DESC' },
    onChangeField: () => undefined,
    onChangeDirection: () => undefined,
    threadsState: {
      status: 'ready',
      threads,
      hasMore: false,
      isLoadingMore: false,
    },
    onOpenThread: () => undefined,
    onRetryThreads: () => undefined,
    onLoadMore: () => undefined,
  },
} satisfies Meta<typeof ThreadsAppView>

/** Общая лента всех тредов по умолчанию: агент не выбран, имена агентов берутся из строк. */
export const ЛентаВсехТредов: StoryObj<typeof meta> = {}

/** Выбран необязательный фильтр по агенту: показаны только его треды. */
export const ТредыВыбранногоАгента: StoryObj<typeof meta> = {
  args: {
    selectedAgentId: 'agent-main',
    threadsState: {
      status: 'ready',
      threads: threads.filter((thread) => thread.agentId === 'agent-main'),
      hasMore: false,
      isLoadingMore: false,
    },
  },
}

/** Выбрана сортировка по токенам по возрастанию. */
export const СортировкаПоТокенам: StoryObj<typeof meta> = {
  args: {
    sort: { field: 'TOKENS_USED', direction: 'ASC' },
  },
}

/** Загружена первая страница, есть следующая — внизу кнопка «Показать ещё». */
export const ЕстьСледующаяСтраница: StoryObj<typeof meta> = {
  args: {
    threadsState: {
      status: 'ready',
      threads,
      hasMore: true,
      isLoadingMore: false,
    },
  },
}

/** Идёт догрузка следующей страницы: кнопка «Показать ещё» заблокирована. */
export const ЗагрузкаЕщё: StoryObj<typeof meta> = {
  args: {
    threadsState: {
      status: 'ready',
      threads,
      hasMore: true,
      isLoadingMore: true,
    },
  },
}

/** Ошибка догрузки следующей страницы с кнопкой «Повторить». */
export const ОшибкаЗагрузкиЕщё: StoryObj<typeof meta> = {
  args: {
    threadsState: {
      status: 'ready',
      threads,
      hasMore: true,
      isLoadingMore: false,
      loadMoreError:
        'Не удалось загрузить следующую страницу: Codex недоступен',
    },
  },
}

/** Идёт загрузка списка агентов. */
export const ЗагрузкаАгентов: StoryObj<typeof meta> = {
  args: {
    agentsState: { status: 'loading' },
    threadsState: { status: 'loading' },
  },
}

/** Агентов ещё нет: окно подсказывает, что ни один агент не настроен. */
export const НетАгентов: StoryObj<typeof meta> = {
  args: {
    agentsState: { status: 'ready', agents: [] },
    threadsState: {
      status: 'ready',
      threads: [],
      hasMore: false,
      isLoadingMore: false,
    },
  },
}

/** Ошибка загрузки списка агентов и кнопка «Повторить». */
export const ОшибкаАгентов: StoryObj<typeof meta> = {
  args: {
    agentsState: {
      status: 'error',
      message: 'Не удалось загрузить список агентов: ядро недоступно',
    },
  },
}

/** Идёт загрузка тредов. */
export const ЗагрузкаТредов: StoryObj<typeof meta> = {
  args: {
    threadsState: { status: 'loading' },
  },
}

/** В общей ленте ещё нет тредов. */
export const ПустаяЛента: StoryObj<typeof meta> = {
  args: {
    threadsState: {
      status: 'ready',
      threads: [],
      hasMore: false,
      isLoadingMore: false,
    },
  },
}

/** У выбранного агента ещё нет тредов. */
export const ПустоУАгента: StoryObj<typeof meta> = {
  args: {
    selectedAgentId: 'agent-main',
    threadsState: {
      status: 'ready',
      threads: [],
      hasMore: false,
      isLoadingMore: false,
    },
  },
}

/** Ошибка загрузки тредов и кнопка «Повторить». */
export const ОшибкаТредов: StoryObj<typeof meta> = {
  args: {
    threadsState: {
      status: 'error',
      message: 'Не удалось загрузить треды: Codex недоступен',
    },
  },
}

export default meta
