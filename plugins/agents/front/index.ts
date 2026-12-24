import { Bot, ListTodo, Settings2, Users } from 'lucide-react'

import type { FrontPlugin } from '@local-ai/plugin-contracts/front'
import { AgentActivityProvider } from './ActivityProvider'
import { AgentsApp } from './AgentsApp'
import { ConfigsApp } from './ConfigsApp'
import { MainAgentApp } from './MainAgentApp'
import { TaskManagerApp } from './TaskManagerApp'

/** Регистрирует провайдер живого потока агентов и приложения рабочего стола. */
const activateAgents = ({
  registerRootProvider,
  registerSystemApp,
}: Parameters<FrontPlugin['activate']>[0]): void => {
  registerRootProvider(AgentActivityProvider)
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
export { TaskManagerApp } from './TaskManagerApp'
export { useAgentActivity } from './useAgentActivity'

export default agentsPlugin
