import {
  Bot,
  ListTodo,
  MessagesSquare,
  ScrollText,
  Settings2,
  Users,
} from 'lucide-react'

import type { FrontPlugin } from '@local-ai/plugin-contracts/front'
import { AgentActivityProvider } from './ActivityProvider'
import { AgentsApp } from './AgentsApp'
import { SnackbarProvider } from './SnackbarProvider'
import { ConfigsApp } from './ConfigsApp'
import { MainAgentApp } from './MainAgentApp'
import { ModelRequestsApp } from './ModelRequestsApp'
import { TaskManagerApp } from './TaskManagerApp'
import { ThreadsApp } from './ThreadsApp'

/** Приоритет снекбара: выше темы, чтобы уведомления наследовали её CSS-переменные. */
const SNACKBAR_PROVIDER_PRIORITY = 100

/** Регистрирует провайдер живого потока агентов и приложения рабочего стола. */
const activateAgents = ({
  registerRootProvider,
  registerSystemApp,
}: Parameters<FrontPlugin['activate']>[0]): void => {
  registerRootProvider(AgentActivityProvider)
  registerRootProvider(SnackbarProvider, {
    priority: SNACKBAR_PROVIDER_PRIORITY,
  })
  registerSystemApp({
    id: 'main-agent',
    title: 'ИИ-Агент',
    description: 'Диалог с агентом в отдельном окне',
    icon: Bot,
    component: MainAgentApp,
  })
  registerSystemApp({
    id: 'task-manager',
    title: 'Таск-менеджер',
    description: 'Активные запросы и выполнение агентов',
    icon: ListTodo,
    component: TaskManagerApp,
  })
  registerSystemApp({
    id: 'agents',
    title: 'Агенты',
    description: 'Список, создание и настройка агентов Codex',
    icon: Users,
    component: AgentsApp,
  })
  registerSystemApp({
    id: 'agent-configs',
    title: 'Конфигурации агентов',
    description: 'Переиспользуемые конфигурации Codex: провайдеры и модели',
    icon: Settings2,
    component: ConfigsApp,
  })
  registerSystemApp({
    id: 'model-requests',
    title: 'Запросы к модели',
    description: 'Полные запросы диалога к модели из trace-бандлов',
    icon: ScrollText,
    component: ModelRequestsApp,
  })
  registerSystemApp({
    id: 'threads',
    title: 'Треды',
    description: 'Треды сообщений агента: даты, токены и сортировка',
    icon: MessagesSquare,
    component: ThreadsApp,
  })
}

/** Плагин интерфейса агентов: управление, диалог и живой таск-менеджер. */
export const agentsPlugin: FrontPlugin = {
  id: 'agents',
  activate: activateAgents,
}

export { AgentActivityProvider } from './ActivityProvider'
export { AgentsApp } from './AgentsApp'
export { ConfigsApp } from './ConfigsApp'
export { MainAgentApp } from './MainAgentApp'
export { ModelRequestsApp } from './ModelRequestsApp'
export { TaskManagerApp } from './TaskManagerApp'
export { ThreadsApp } from './ThreadsApp'
export { TaskManagerStatus } from './TaskManagerStatus'
export type { TaskManagerStatusProps } from './TaskManagerStatus/interfaces'
export { useAgentActivity, useAgentActivityActions } from './useAgentActivity'
export { useSnackbar } from './useSnackbar'

export default agentsPlugin
