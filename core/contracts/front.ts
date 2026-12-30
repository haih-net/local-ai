import type { ComponentType, ReactNode } from 'react'

import type { PluginManifest } from './manifest'

/** Компонент значка, который системная оболочка умеет скрывать от экранных дикторов. */
export type FrontPluginIcon = ComponentType<{
  'aria-hidden'?: boolean | 'true' | 'false'
}>

/** Описание приложения, которое плагин добавляет в системную оболочку. */
export interface SystemAppDefinition {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly icon: FrontPluginIcon
  readonly component: ComponentType<SystemAppComponentProps>
  /** Порядок пункта в оболочке: меньшие значения идут раньше. */
  readonly order?: number
}

/** Свойства, которые ядро передаёт оболочке без раскрытия реестра плагинов. */
export interface SystemShellProps {
  readonly apps: readonly RegisteredSystemApp[]
  readonly reportPluginError: (pluginId: string, error: Error) => void
}

/** Обёртка React-контекста, зарегистрированная плагином. */
export interface FrontRootProvider {
  readonly id: string
  readonly component: ComponentType<{ children: ReactNode }>
  readonly sourcePluginId: string
  readonly priority: number
}

/** Оболочка рабочего стола, подключаемая как единственная поверхность ядра. */
export interface SystemShellRegistration {
  readonly component: ComponentType<SystemShellProps>
  readonly sourcePluginId: string
}

/** Именованное приложение с указанием плагина-владельца. */
export interface RegisteredSystemApp extends SystemAppDefinition {
  readonly sourcePluginId: string
}

/** Полный снимок вкладов успешно активированных фронтовых плагинов. */
export interface FrontPluginContributions {
  readonly providers: readonly FrontRootProvider[]
  readonly shell?: SystemShellRegistration
  readonly systemApps: readonly RegisteredSystemApp[]
}

/** Ошибка загрузки, активации или регистрации отдельного плагина. */
export interface FrontPluginIssue {
  readonly pluginId: string
  readonly message: string
}

/** Результат запуска фронтовых плагинов, пригодный для диагностического режима ядра. */
export interface FrontPluginSnapshot {
  readonly activePluginIds: readonly string[]
  readonly contributions: FrontPluginContributions
  readonly issues: readonly FrontPluginIssue[]
}

/** Опции регистрации корневого provider. */
export interface RootProviderRegistrationOptions {
  readonly priority?: number
}

/** API активации, который получает фронтовый плагин от ядра. */
export interface FrontPluginActivationContext {
  readonly registerRootProvider: (
    component: ComponentType<{ children: ReactNode }>,
    options?: RootProviderRegistrationOptions,
  ) => void
  readonly registerSystemApp: (definition: SystemAppDefinition) => void
  readonly registerSystemShell: (
    component: ComponentType<SystemShellProps>,
  ) => void
  readonly reportWarning: (message: string) => void
}

/** Публичный контракт фронтовой части плагина. */
export interface FrontPlugin {
  readonly id: string
  readonly activate: (
    context: FrontPluginActivationContext,
  ) => void | Promise<void>
}

/** Модуль фронтового плагина, загружаемый независимо от остальных расширений. */
export interface FrontPluginModule {
  readonly default: FrontPlugin
}

/** Запись загрузчика, собранная из манифеста плагина. */
export interface FrontPluginEntry {
  readonly manifest: PluginManifest
  readonly load: () => Promise<FrontPluginModule>
}

/** Граница восстановления с необязательным резервным интерфейсом. */
export interface PluginErrorBoundaryProps {
  readonly children: ReactNode
  readonly fallback: ReactNode | ((error: Error) => ReactNode)
  readonly onError?: (error: Error) => void
}

/** Адрес единого GraphQL-эндпоинта ядра. */
export const GRAPHQL_ENDPOINT = '/api/graphql'

/** Событие окна с просьбой открыть системное приложение. */
export const OPEN_SYSTEM_APP_EVENT = 'local-ai:open-system-app'

/** Полезная нагрузка события открытия системного приложения. */
export interface OpenSystemAppEventDetail {
  readonly appId: string
  readonly params?: Readonly<Record<string, string>>
}

/** Событие Vite о том, что исходники интерфейса изменились и нужен перезапуск приложения. */
export const FRONT_CHANGED_EVENT = 'local-ai:front-changed'

/** Событие окна об изменении состава агентов. */
export const AGENT_LIST_CHANGED_EVENT = 'local-ai:agents-changed'

/** Событие окна об изменении списка конфигураций агентов. */
export const AGENT_CONFIG_LIST_CHANGED_EVENT = 'local-ai:agent-configs-changed'

/** Просит оболочку открыть системное приложение по идентификатору. */
export function openSystemApp(
  appId: string,
  params?: Readonly<Record<string, string>>,
): void {
  if (typeof window === 'undefined') {
    return
  }
  const detail: OpenSystemAppEventDetail =
    params === undefined ? { appId } : { appId, params }

  window.dispatchEvent(
    new CustomEvent<OpenSystemAppEventDetail>(OPEN_SYSTEM_APP_EVENT, {
      detail,
    }),
  )
}

/** Сообщает оболочке и окнам, что список агентов изменился. */
export function notifyAgentListChanged(): void {
  if (typeof window === 'undefined') {
    return
  }
  window.dispatchEvent(new CustomEvent(AGENT_LIST_CHANGED_EVENT))
}

/** Сообщает оболочке и окнам, что список конфигураций агентов изменился. */
export function notifyAgentConfigListChanged(): void {
  if (typeof window === 'undefined') {
    return
  }
  window.dispatchEvent(new CustomEvent(AGENT_CONFIG_LIST_CHANGED_EVENT))
}

interface GraphqlErrorPayload {
  readonly message?: unknown
}

interface GraphqlResponse<TData> {
  readonly data?: TData
  readonly errors?: readonly GraphqlErrorPayload[]
}

/** Отправляет GraphQL-запрос в ядро и возвращает данные либо понятную ошибку. */
export async function requestGraphql<TData>(
  query: string,
  variables: Readonly<Record<string, unknown>> = {},
  signal?: AbortSignal,
): Promise<TData> {
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    ...(signal === undefined ? {} : { signal }),
  })

  if (!response.ok) {
    throw new Error(`GraphQL-сервер вернул статус ${response.status}`)
  }

  const payload = (await response.json()) as GraphqlResponse<TData>
  const firstError = payload.errors?.[0]

  if (firstError !== undefined) {
    throw new Error(
      typeof firstError.message === 'string'
        ? firstError.message
        : 'GraphQL-запрос завершился ошибкой',
    )
  }

  if (payload.data === undefined) {
    throw new Error('GraphQL-ответ не содержит данных')
  }

  return payload.data
}

/** Свойства, которые оболочка передаёт компоненту окна приложения. */
export interface SystemAppComponentProps {
  readonly params?: Readonly<Record<string, string>>
  readonly openAgentWindow?: (agentId: string, title: string) => void
}
