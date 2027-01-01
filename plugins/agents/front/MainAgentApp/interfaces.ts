import type { RefObject } from 'react'

import type { AgentSummary } from '../api/contracts'
import type { AgentContextView, AgentTokenUsageView } from '../usage'

/** Ошибка выполнения реплики агента. */
export interface MainAgentError {
  readonly code?: string
  readonly message: string
}

/** Текстовая часть ответа агента, собранная по itemId. */
export interface MainAgentMessage {
  readonly itemId: string
  readonly text: string
}

/** Состояние инструмента или служебного шага внутри ответа. */
export type MainAgentActivityStatus =
  'running' | 'succeeded' | 'failed' | 'info'

/** Строка активности агента: вызов инструмента, предупреждение или прогресс. */
export interface MainAgentActivity {
  readonly id: string
  readonly title: string
  readonly detail?: string
  readonly status: MainAgentActivityStatus
}

/** Статус реплики агента в окне диалога. */
export type MainAgentTurnStatus =
  'streaming' | 'succeeded' | 'failed' | 'cancelled'

/** Один обмен с агентом: сообщение пользователя и потоковый ответ. */
export interface MainAgentTurn {
  readonly id: string
  readonly prompt: string
  readonly messages: readonly MainAgentMessage[]
  readonly activities: readonly MainAgentActivity[]
  readonly status: MainAgentTurnStatus
  readonly error?: MainAgentError
  /** Накопленный расход токенов хода из событий token.usage. */
  readonly usage?: AgentTokenUsageView
  /** Контекст на последнем шаге хода. */
  readonly context?: AgentContextView
}

/** Состояние загрузки истории открытого диалога агента. */
export type MainAgentHistoryState =
  | { readonly status: 'ready'; readonly warning?: string }
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }

/** Состояние и действия диалога с агентом. */
export interface AgentChatController {
  readonly turns: readonly MainAgentTurn[]
  readonly isStreaming: boolean
  /** Актуальный идентификатор треда, включая созданный первым сообщением. */
  readonly sessionId?: string
  /** Последний полученный контекст диалога; хранится только в памяти окна. */
  readonly context?: AgentContextView
  /** Состояние загрузки истории выбранного диалога. */
  readonly history: MainAgentHistoryState
  /** Локальный флаг «Отладка запросов»: действует на ходы, пока включён. */
  readonly debugRequests: boolean
  /** Переключает локальный флаг отладки запросов в окне диалога. */
  readonly setDebugRequests: (enabled: boolean) => void
  /** Повторяет загрузку истории выбранного диалога. */
  readonly retryHistory: () => void
  readonly send: (message: string) => void
  readonly stop: () => void
}

/** Состояние выбора агента для окна «ИИ-Агент». */
export type MainAgentSelectionState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | { readonly status: 'missing'; readonly agentId: string }
  | { readonly status: 'no-agents'; readonly dismissed: boolean }
  | { readonly status: 'ready'; readonly agent: AgentSummary }

/** Загрузка списка агентов и выбор запрошенного или первого агента. */
export interface MainAgentSelectionController {
  readonly state: MainAgentSelectionState
  readonly reload: () => void
  readonly dismissOnboarding: () => void
  readonly selectAgent: (agent: AgentSummary) => void
}

/** Свойства окна диалога с конкретным агентом. */
export interface MainAgentChatProps {
  readonly agent: AgentSummary
  /** Идентификатор диалога из списка тредов; без него окно начинает новый тред. */
  readonly sessionId?: string
  /** Идентификатор запроса нового диалога: новое значение начинает пустой тред. */
  readonly newDialogId?: string
}

/** Свойства строки ввода сообщения в окне диалога. */
export interface MainAgentAppChatComposerProps {
  /** Поле недоступно: история диалога ещё не готова. */
  readonly isDisabled: boolean
  /** Агент отвечает: вместо отправки показывается кнопка остановки. */
  readonly isStreaming: boolean
  /** Передаёт подготовленный текст сообщения в диалог. */
  readonly onSend: (message: string) => void
  /** Просит отменить активный вызов агента. */
  readonly onStop: () => void
}

/** Зависимости автопрокрутки переписки: её содержимое и ключ переключаемого диалога. */
export interface ChatAutoScrollOptions {
  /** Значение, изменение которого прокручивает переписку вниз при включённой автопрокрутке. */
  readonly content: unknown
  /** Ключ диалога: его смена возвращает автопрокрутку и ставит переписку в самый низ. */
  readonly resetKey: unknown
}

/** Состояние и действия автопрокрутки переписки диалога. */
export interface ChatAutoScrollController {
  /** Ссылка на прокручиваемую зону переписки. */
  readonly containerRef: RefObject<HTMLDivElement | null>
  /** Показывает, что переписка прокручена не до конца и уместна кнопка «вниз». */
  readonly isAwayFromBottom: boolean
  /** Показывает, что новые сообщения прокручивают переписку вниз. */
  readonly isFollowing: boolean
  /** Передаёт ручную прокрутку зоны переписки. */
  readonly handleScroll: () => void
  /** Отмечает наведение мыши на зону прокрутки переписки. */
  readonly handleMouseEnter: () => void
  /** Отмечает уход мыши из зоны прокрутки переписки. */
  readonly handleMouseLeave: () => void
  /** Плавно прокручивает переписку вниз за 0.3 с и возвращает автопрокрутку. */
  readonly scrollToBottom: () => void
}

/** Свойства выпадающего меню с данными агента в шапке диалога. */
export interface MainAgentAppChatAgentMenuProps {
  readonly agent: AgentSummary
}

/** Свойства круглой кнопки, прокручивающей переписку вниз. */
export interface MainAgentAppChatScrollDownProps {
  /** Запускает плавную прокрутку переписки вниз. */
  readonly onPress: () => void
}

/** Свойства сценария создания агента. */
export interface MainAgentOnboardingProps {
  readonly dismissed: boolean
  readonly onCreated: (agent: AgentSummary) => void
  readonly onDismiss: () => void
}

/** Свойства представления одного обмена с агентом. */
export interface MainAgentTurnViewProps {
  readonly turn: MainAgentTurn
}
