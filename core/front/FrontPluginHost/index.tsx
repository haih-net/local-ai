import type React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type {
  FrontPluginEntry,
  FrontPluginIssue,
  FrontPluginSnapshot,
} from '../../contracts/front'
import { CoreSkeleton } from '../CoreSkeleton'
import { subscribeFrontChanges } from '../frontChanges'
import { PluginErrorBoundary } from '../PluginErrorBoundary'
import { PluginNotifications } from '../PluginNotifications'
import type { PluginNotification } from '../PluginNotifications/interfaces'
import { activateFrontPlugins, wrapWithFrontProviders } from '../plugin-runtime'

interface FrontPluginHostProps {
  readonly entries: readonly FrontPluginEntry[]
}

/** Идентификатор уведомления о правках исходников интерфейса. */
const FRONT_CHANGED_NOTIFICATION_ID = 'core:front-changed'

/** Загружает фронтовые плагины и передаёт оболочке только их публичные вклады. */
export const FrontPluginHost: React.FC<FrontPluginHostProps> = ({
  entries,
}) => {
  const [snapshot, setSnapshot] = useState<FrontPluginSnapshot>()
  const [loadingError, setLoadingError] = useState<Error>()
  const [renderIssues, setRenderIssues] = useState<readonly FrontPluginIssue[]>(
    [],
  )

  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<
    ReadonlySet<string>
  >(new Set())

  const [isUpdateAvailable, setIsUpdateAvailable] = useState(false)

  useEffect(() => {
    let isCancelled = false

    void activateFrontPlugins(entries)
      .then((nextSnapshot) => {
        if (!isCancelled) {
          setSnapshot(nextSnapshot)
        }
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setLoadingError(
            error instanceof Error ? error : new Error(String(error)),
          )
        }
      })

    return () => {
      isCancelled = true
    }
  }, [entries])

  useEffect(() => subscribeFrontChanges(() => setIsUpdateAvailable(true)), [])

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

  /** Применяет правки исходников полной перезагрузкой приложения. */
  const reloadApplication = useCallback((): void => {
    window.location.reload()
  }, [])

  const notifications = useMemo<readonly PluginNotification[]>(() => {
    const notices = new Map<string, PluginNotification>()

    /** Добавляет уведомление с именем плагина, если пользователь его не закрыл. */
    const addNotice = (
      pluginId: string | undefined,
      message: string,
      action?: PluginNotification['action'],
    ): void => {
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
        ...(action === undefined ? {} : { action }),
      })
    }

    if (loadingError !== undefined) {
      addNotice(
        undefined,
        `Не удалось загрузить интерфейс: ${loadingError.message}`,
      )
    }

    for (const issue of snapshot?.issues ?? []) {
      addNotice(issue.pluginId, issue.message)
    }

    for (const issue of renderIssues) {
      addNotice(issue.pluginId, issue.message)
    }

    if (isUpdateAvailable) {
      notices.set(FRONT_CHANGED_NOTIFICATION_ID, {
        id: FRONT_CHANGED_NOTIFICATION_ID,
        message: 'Исходники интерфейса изменились. Обновите приложение.',
        action: { label: 'Обновиться', run: reloadApplication },
      })
    }

    return [...notices.values()]
  }, [
    dismissedNotificationIds,
    loadingError,
    pluginNames,
    renderIssues,
    isUpdateAvailable,
    reloadApplication,
    snapshot,
  ])

  /** Скрывает уведомление до следующего сбоя или правки исходников. */
  const handleDismissNotification = useCallback(
    (notificationId: string): void => {
      setDismissedNotificationIds((current) =>
        new Set(current).add(notificationId),
      )
    },
    [],
  )

  const content = useMemo(() => {
    if (snapshot === undefined) {
      return <CoreSkeleton />
    }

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
          >
            <Provider>{children}</Provider>
          </PluginErrorBoundary>
        )
      },
    )
  }, [reportPluginError, snapshot])

  if (snapshot === undefined && loadingError === undefined) {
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
