import { AGENT_LIST_CHANGED_EVENT } from '@local-ai/plugin-contracts/front'
import { useCallback, useEffect, useRef, useState } from 'react'

import { fetchOfis3dAgents } from '../../api/agents'
import { resolveOfis3dAvatarUrls } from '../../api/avatarUrls'
import type { Ofis3dAvatarUrlOptions } from '../../api/interfaces'
import type { Ofis3dSceneAgent } from '../../interfaces'
import type { UseOfis3dAgentsParams, UseOfis3dAgentsResult } from './interfaces'

/**
 * Загружает агентов компании из ядра и проставляет каждому адрес аватара
 * (свой GLB или фолбэк). Перезагружает список по событию окна
 * `AGENT_LIST_CHANGED_EVENT`, устаревшие ответы игнорирует. Пока новый
 * список не пришёл, на сцене остаётся прежний — окно не мигает.
 */
export const useOfis3dAgents = ({
  enabled,
  avatarsBaseUrl,
  fallbackAvatarUrl,
}: UseOfis3dAgentsParams): UseOfis3dAgentsResult => {
  const [agents, setAgents] = useState<readonly Ofis3dSceneAgent[]>()
  const [error, setError] = useState<string>()
  const requestRef = useRef(0)

  /** Загружает агентов и адреса аватаров, отбрасывая устаревшие ответы. */
  const load = useCallback((): void => {
    if (!enabled) {
      return
    }

    const requestId = requestRef.current + 1

    requestRef.current = requestId

    const options: Ofis3dAvatarUrlOptions = {
      ...(avatarsBaseUrl === undefined ? {} : { baseUrl: avatarsBaseUrl }),
      ...(fallbackAvatarUrl === undefined
        ? {}
        : { fallbackUrl: fallbackAvatarUrl }),
    }

    void fetchOfis3dAgents()
      .then((loadedAgents) => resolveOfis3dAvatarUrls(loadedAgents, options))
      .then((resolvedAgents) => {
        if (requestRef.current !== requestId) {
          return
        }

        setAgents(resolvedAgents)
        setError(undefined)
      })
      .catch((reason: unknown) => {
        if (requestRef.current !== requestId) {
          return
        }

        setError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось загрузить список агентов',
        )
      })
  }, [avatarsBaseUrl, enabled, fallbackAvatarUrl])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!enabled) {
      return
    }

    window.addEventListener(AGENT_LIST_CHANGED_EVENT, load)

    return () => {
      window.removeEventListener(AGENT_LIST_CHANGED_EVENT, load)
    }
  }, [enabled, load])

  return {
    ...(agents === undefined ? {} : { agents }),
    ...(error === undefined ? {} : { error }),
  }
}
