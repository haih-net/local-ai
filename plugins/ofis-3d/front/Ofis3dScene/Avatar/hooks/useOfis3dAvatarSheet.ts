import { useEffect, useState } from 'react'

import { resolveOfis3dAvatarSheet } from '../../../api/avatarSheets'
import type { Ofis3dAvatarSheet } from '../../../api/interfaces'
import type { Ofis3dAvatarClip } from '../../../animation/interfaces'

/** Состояние поиска спрайт-листа: `undefined` — ещё ищем. */
interface SheetState {
  readonly key: string
  readonly sheet: Ofis3dAvatarSheet | null
}

/**
 * Ищет спрайт-лист агента под текущий клип. `undefined` — поиск ещё идёт
 * (ничего не рисуем, чтобы не мигать GLB перед спрайтом), `null` — листов
 * нет и сцена берёт GLB-модель, объект — полоса кадров, число кадров и темп.
 */
export const useOfis3dAvatarSheet = (
  agentId: string,
  clip: Ofis3dAvatarClip,
): Ofis3dAvatarSheet | null | undefined => {
  const key = `${agentId}|${clip}`
  const [state, setState] = useState<SheetState>()

  useEffect(() => {
    let cancelled = false

    void resolveOfis3dAvatarSheet(agentId, clip).then((sheet) => {
      if (!cancelled) {
        setState({ key, sheet })
      }
    })

    return () => {
      cancelled = true
    }
  }, [agentId, clip, key])

  return state?.key === key ? state.sheet : undefined
}
