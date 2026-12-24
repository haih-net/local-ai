import { useCallback, useEffect, useRef, useState } from 'react'

import { AGENT_LIST_CHANGED_EVENT } from '@local-ai/plugin-contracts/front'

import type {
  CreateDesktopShortcutInput,
  DesktopShortcut,
  DesktopShortcutAgentTarget,
  UpdateDesktopShortcutInput,
} from '../../api/contracts'
import type { DesktopShortcutsController } from '../interfaces'
import {
  createDesktopShortcut,
  deleteDesktopShortcut,
  fetchDesktopShortcutAgentTargets,
  fetchDesktopShortcuts,
  updateDesktopShortcut,
} from '../../api/desktopShortcuts'

/** Загружает ярлыки и доступных агентов, обновляя их при изменении списка агентов. */
export const useDesktopShortcuts = (): DesktopShortcutsController => {
  const [shortcuts, setShortcuts] = useState<readonly DesktopShortcut[]>([])
  const [agents, setAgents] = useState<readonly DesktopShortcutAgentTarget[]>(
    [],
  )

  const requestRef = useRef(0)

  /** Обновляет ярлыки и список агентов, игнорируя устаревшие ответы. */
  const reload = useCallback((): void => {
    const requestId = requestRef.current + 1
    requestRef.current = requestId

    void Promise.all([
      fetchDesktopShortcuts(),
      fetchDesktopShortcutAgentTargets(),
    ])
      .then(([loadedShortcuts, loadedAgents]) => {
        if (requestRef.current !== requestId) {
          return
        }
        setShortcuts(loadedShortcuts)
        setAgents(loadedAgents)
      })
      .catch(() => {
        // Ядро может быть недоступно при первом рендере: оставляем ярлыки по умолчанию.
      })
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  useEffect(() => {
    window.addEventListener(AGENT_LIST_CHANGED_EVENT, reload)

    return () => {
      window.removeEventListener(AGENT_LIST_CHANGED_EVENT, reload)
    }
  }, [reload])

  /** Создаёт сохранённый ярлык и обновляет рабочий стол. */
  const create = useCallback(
    async (input: CreateDesktopShortcutInput): Promise<void> => {
      await createDesktopShortcut(input)
      reload()
    },
    [reload],
  )

  /** Изменяет сохранённый ярлык и обновляет рабочий стол. */
  const update = useCallback(
    async (id: string, input: UpdateDesktopShortcutInput): Promise<void> => {
      await updateDesktopShortcut(id, input)
      reload()
    },
    [reload],
  )

  /** Удаляет сохранённый ярлык и обновляет рабочий стол. */
  const remove = useCallback(
    async (id: string): Promise<void> => {
      await deleteDesktopShortcut(id)
      reload()
    },
    [reload],
  )

  return { shortcuts, agents, reload, create, update, remove }
}
