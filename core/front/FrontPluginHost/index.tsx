import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type {
  FrontPluginEntry,
  FrontPluginIssue,
  FrontPluginModule,
  FrontPluginSnapshot,
} from '../../contracts/front'
import { CoreSkeleton } from '../CoreSkeleton'
import { PluginErrorBoundary } from '../PluginErrorBoundary'
import { PluginNotifications } from '../PluginNotifications'
import type { PluginNotification } from '../PluginNotifications/interfaces'
import {
  activateFrontPlugins,
  EMPTY_FRONT_PLUGIN_CONTRIBUTIONS,
  wrapWithFrontProviders,
} from '../plugin-runtime'

interface FrontPluginHostProps {
  readonly entries: readonly FrontPluginEntry[]
}

const initialSnapshot: FrontPluginSnapshot = {
  activePluginIds: [],
  contributions: EMPTY_FRONT_PLUGIN_CONTRIBUTIONS,
  issues: [],
  revision: 0,
}

/** Определяет плагины, которые должны загрузить новый код вместе с изменённым основанием. */
const getInvalidatedPluginIds = (
  entries: readonly FrontPluginEntry[],
  changedPluginId: string,
): ReadonlySet<string> => {
  const invalidated = new Set([changedPluginId])
  let expanded = true

  while (expanded) {
    expanded = false

    for (const entry of entries) {
      if (
        !invalidated.has(entry.manifest.id) &&
        entry.manifest.dependencies.some((dependencyId) =>
          invalidated.has(dependencyId),
        )
      ) {
        invalidated.add(entry.manifest.id)
        expanded = true
      }
    }
  }

  return invalidated
}

/** Извлекает идентификатор плагина из недоверенного payload события Vite. */
const readChangedPluginId = (payload: unknown): string | undefined => {
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('pluginId' in payload) ||
    typeof payload.pluginId !== 'string'
  ) {
    return undefined
  }

  return payload.pluginId
}

/** Загружает фронтовые плагины и передаёт оболочке только их публичные вклады. */
export const FrontPluginHost: React.FC<FrontPluginHostProps> = ({
  entries,
}) => {
  const [snapshot, setSnapshot] = useState(initialSnapshot)
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const [loadingError, setLoadingError] = useState<Error>()
  const [renderIssues, setRenderIssues] = useState<readonly FrontPluginIssue[]>(
    [],
  )

  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<
    ReadonlySet<string>
  >(new Set())

  const latestRevision = useRef(0)
  const hasLoaded = useRef(false)
  const moduleCache = useRef(new Map<string, FrontPluginModule>())

  /** Запускает новый снимок плагинов, не перезагружая документ ядра. */
  const refresh = useCallback(
    async (revision: number, changedPluginId?: string): Promise<void> => {
      if (revision < latestRevision.current) {
        return
      }

      latestRevision.current = revision
      const isInitialLoad = !hasLoaded.current

      if (isInitialLoad) {
        setIsInitialLoading(true)
        setLoadingError(undefined)
      }

      try {
        const invalidated = new Set(
          changedPluginId === undefined
            ? []
            : getInvalidatedPluginIds(entries, changedPluginId),
        )

        const entriesForRevision = entries.map((entry) => ({
          manifest: entry.manifest,
          load: async (moduleRevision: number): Promise<FrontPluginModule> => {
            const cached = moduleCache.current.get(entry.manifest.id)

            if (cached !== undefined && !invalidated.has(entry.manifest.id)) {
              return cached
            }

            const module = await entry.load(
              invalidated.has(entry.manifest.id) ? moduleRevision : 0,
            )

            moduleCache.current.set(entry.manifest.id, module)
            return module
          },
        }))

        const nextSnapshot = await activateFrontPlugins(
          entriesForRevision,
          revision,
        )

        if (revision !== latestRevision.current) {
          return
        }

        hasLoaded.current = true
        setSnapshot(nextSnapshot)
        setRenderIssues([])
        setDismissedNotificationIds(new Set())
        setLoadingError(undefined)
      } catch (error) {
        if (revision === latestRevision.current) {
          setLoadingError(
            error instanceof Error ? error : new Error(String(error)),
          )
        }
      } finally {
        if (isInitialLoad && revision === latestRevision.current) {
          setIsInitialLoading(false)
        }
      }
    },
    [entries],
  )

  useEffect(() => {
    void refresh(0)
  }, [refresh])

  useEffect(() => {
    if (import.meta.hot === undefined) {
      return
    }

    /** Пересобирает вклады после изменения файлов только внутри разрешённых плагинов. */
    const handlePluginChange = (payload: unknown): void => {
      const pluginId = readChangedPluginId(payload)

      if (pluginId !== undefined) {
        void refresh(Date.now(), pluginId)
      }
    }

    import.meta.hot.on('local-ai:plugin-changed', handlePluginChange)
    return () =>
      import.meta.hot?.off('local-ai:plugin-changed', handlePluginChange)
  }, [refresh])

  const pluginNames = useMemo(
    () =>
      new Map(entries.map((entry) => [entry.manifest.id, entry.manifest.name])),
    [entries],
  )

  /** Запоминает ошибку рендера модуля, чтобы показать её в уведомлении ядра. */
  const reportPluginError = useCallback(
    (pluginId: string, error: Error): void => {
      setRenderIssues((current) =>
        current.some(
          (issue) =>
            issue.pluginId === pluginId && issue.message === error.message,
        )
          ? current
          : [...current, { pluginId, message: error.message }],
      )
    },
    [],
  )

  const notifications = useMemo<readonly PluginNotification[]>(() => {
    const notices = new Map<string, PluginNotification>()

    /** Добавляет уведомление с именем плагина, если пользователь его не закрыл. */
    const addNotice = (pluginId: string | undefined, message: string): void => {
      const id = `${pluginId ?? 'core'}:${message}`

      if (dismissedNotificationIds.has(id)) {
        return
      }

      const pluginName =
        pluginId === undefined
          ? undefined
          : (pluginNames.get(pluginId) ?? pluginId)

      notices.set(id, {
        id,
        message:
          pluginName === undefined ? message : `${pluginName}: ${message}`,
      })
    }

    if (loadingError !== undefined) {
      addNotice(
        undefined,
        `Не удалось загрузить интерфейс: ${loadingError.message}`,
      )
    }

    for (const issue of snapshot.issues) {
      addNotice(issue.pluginId, issue.message)
    }

    for (const issue of renderIssues) {
      addNotice(issue.pluginId, issue.message)
    }

    return [...notices.values()]
  }, [
    dismissedNotificationIds,
    loadingError,
    pluginNames,
    renderIssues,
    snapshot.issues,
  ])

  /** Скрывает уведомление до следующей перезагрузки модулей. */
  const handleDismissNotification = useCallback(
    (notificationId: string): void => {
      setDismissedNotificationIds((current) =>
        new Set(current).add(notificationId),
      )
    },
    [],
  )

  const content = useMemo(() => {
    const shell = snapshot.contributions.shell

    /** Создаёт обработчик ошибки рендера для плагина-владельца. */
    const createErrorReporter =
      (pluginId: string) =>
      (error: Error): void =>
        reportPluginError(pluginId, error)

    if (shell === undefined) {
      return <CoreSkeleton />
    }

    const Shell = shell.component
    const shellContent = (
      <PluginErrorBoundary
        fallback={<CoreSkeleton />}
        onError={createErrorReporter(shell.sourcePluginId)}
        resetKey={String(snapshot.revision)}
      >
        <Shell
          apps={snapshot.contributions.systemApps}
          reportPluginError={reportPluginError}
        />
      </PluginErrorBoundary>
    )

    return wrapWithFrontProviders(
      shellContent,
      snapshot.contributions,
      (children, provider) => {
        const Provider = provider.component

        return (
          <PluginErrorBoundary
            fallback={<CoreSkeleton />}
            onError={createErrorReporter(provider.sourcePluginId)}
            resetKey={String(snapshot.revision)}
          >
            <Provider>{children}</Provider>
          </PluginErrorBoundary>
        )
      },
    )
  }, [reportPluginError, snapshot])

  if (isInitialLoading) {
    return <CoreSkeleton />
  }

  return (
    <>
      {content}
      <PluginNotifications
        notifications={notifications}
        onDismiss={handleDismissNotification}
      />
    </>
  )
}
