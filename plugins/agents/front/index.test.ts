import {
  Bot,
  ListTodo,
  MessagesSquare,
  ScrollText,
  Settings2,
  Users,
} from 'lucide-react'
import { describe, expect, it, vi } from 'vitest'

import { AgentActivityProvider } from './ActivityProvider'
import { AgentsApp } from './AgentsApp'
import { SnackbarProvider } from './SnackbarProvider'
import { ConfigsApp } from './ConfigsApp'
import { MainAgentApp } from './MainAgentApp'
import { ModelRequestsApp } from './ModelRequestsApp'
import { TaskManagerApp } from './TaskManagerApp'
import { ThreadsApp } from './ThreadsApp'
import { agentsPlugin } from '.'

describe('agentsPlugin', () => {
  it('регистрирует провайдер потока, управление агентами и конфигурациями, окно ИИ-Агента и таск-менеджер', async () => {
    const registerRootProvider = vi.fn()
    const registerSystemApp = vi.fn()
    const registerSystemShell = vi.fn()
    const reportWarning = vi.fn()

    await agentsPlugin.activate({
      registerRootProvider,
      registerSystemApp,
      registerSystemShell,
      reportWarning,
    })

    expect(agentsPlugin.id).toBe('agents')
    expect(registerRootProvider).toHaveBeenCalledWith(AgentActivityProvider)
    expect(registerRootProvider).toHaveBeenCalledWith(SnackbarProvider, {
      priority: 100,
    })
    expect(registerSystemApp).toHaveBeenNthCalledWith(1, {
      id: 'main-agent',
      title: 'ИИ-Агент',
      description: 'Диалог с агентом в отдельном окне',
      icon: Bot,
      component: MainAgentApp,
    })
    expect(registerSystemApp).toHaveBeenNthCalledWith(2, {
      id: 'task-manager',
      title: 'Таск-менеджер',
      description: 'Активные запросы и выполнение агентов',
      icon: ListTodo,
      component: TaskManagerApp,
    })
    expect(registerSystemApp).toHaveBeenNthCalledWith(3, {
      id: 'agents',
      title: 'Агенты',
      description: 'Список, создание и настройка агентов Codex',
      icon: Users,
      component: AgentsApp,
    })
    expect(registerSystemApp).toHaveBeenNthCalledWith(4, {
      id: 'agent-configs',
      title: 'Конфигурации агентов',
      description: 'Переиспользуемые конфигурации Codex: провайдеры и модели',
      icon: Settings2,
      component: ConfigsApp,
    })
    expect(registerSystemApp).toHaveBeenNthCalledWith(5, {
      id: 'model-requests',
      title: 'Запросы к модели',
      description: 'Полные запросы диалога к модели из trace-бандлов',
      icon: ScrollText,
      component: ModelRequestsApp,
    })
    expect(registerSystemApp).toHaveBeenNthCalledWith(6, {
      id: 'threads',
      title: 'Треды',
      description: 'Треды сообщений агента: даты, токены и сортировка',
      icon: MessagesSquare,
      component: ThreadsApp,
    })
  })
})
