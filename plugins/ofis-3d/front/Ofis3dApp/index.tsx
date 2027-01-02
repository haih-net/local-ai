import { openSystemApp } from '@local-ai/plugin-contracts/front'
import type React from 'react'
import { Suspense, lazy, useCallback, useMemo, useState } from 'react'

import { useOfis3dAgents } from './hooks/useOfis3dAgents'
import type { Ofis3dAppProps } from './interfaces'
import {
  Ofis3dAppErrorStyled,
  Ofis3dAppHintStyled,
  Ofis3dAppLoadingStyled,
  Ofis3dAppSelectedStyled,
  Ofis3dAppStyled,
} from './index.styles'

/** Ленивая сцена: three, React Three Fiber и сама сцена грузятся только при открытии окна. */
const LazyOfis3dScene = lazy(async () => {
  const { Ofis3dScene } = await import('../Ofis3dScene')

  return { default: Ofis3dScene }
})

/**
 * Окно приложения «3D-офис». Лёгкое: держит список агентов из ядра, рамку и
 * подсказки, а тяжёлую сцену подгружает отдельным чанком. Клик по аватару
 * выбирает агента, клик по полу ведёт выбранного, двойной клик открывает
 * окно «ИИ-Агент» с этим агентом. Пока агенты грузятся или ядро не ответило,
 * показывает статус вместо сцены.
 */
export const Ofis3dApp: React.FC<Ofis3dAppProps> = ({
  agents: mockAgents,
  avatarsBaseUrl,
  fallbackAvatarUrl,
  onOpenAgent,
}) => {
  const fetched = useOfis3dAgents({
    enabled: mockAgents === undefined,
    ...(avatarsBaseUrl === undefined ? {} : { avatarsBaseUrl }),
    ...(fallbackAvatarUrl === undefined ? {} : { fallbackAvatarUrl }),
  })

  const sceneAgents = mockAgents ?? fetched.agents
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null)

  const selectedAgent = useMemo(
    () => sceneAgents?.find((agent) => agent.id === selectedAgentId) ?? null,
    [sceneAgents, selectedAgentId],
  )

  /** Открывает окно диалога с агентом: по умолчанию — «ИИ-Агент» с его id. */
  const handleOpenAgent = useCallback(
    (agentId: string): void => {
      if (onOpenAgent !== undefined) {
        onOpenAgent(agentId)

        return
      }

      openSystemApp('main-agent', { agentId })
    },
    [onOpenAgent],
  )

  return (
    <Ofis3dAppStyled>
      {sceneAgents === undefined ? (
        fetched.error === undefined ? (
          <Ofis3dAppLoadingStyled role="status">
            Загрузка офиса…
          </Ofis3dAppLoadingStyled>
        ) : (
          <Ofis3dAppErrorStyled role="alert">
            Не удалось загрузить агентов: {fetched.error}
          </Ofis3dAppErrorStyled>
        )
      ) : (
        <>
          <Suspense
            fallback={
              <Ofis3dAppLoadingStyled role="status">
                Загрузка сцены…
              </Ofis3dAppLoadingStyled>
            }
          >
            <LazyOfis3dScene
              agents={sceneAgents}
              selectedAgentId={selectedAgent?.id ?? null}
              onSelectAgent={setSelectedAgentId}
              onOpenAgent={handleOpenAgent}
            />
          </Suspense>
          <Ofis3dAppSelectedStyled aria-live="polite">
            {selectedAgent === null
              ? 'Кликните по аватару, чтобы выбрать'
              : `Выбран: ${selectedAgent.name}`}
          </Ofis3dAppSelectedStyled>
        </>
      )}
      <Ofis3dAppHintStyled>
        Клик по аватару — выбрать · клик по полу — идти · двойной клик — диалог
        · перетаскивание — вращение · колесо — зум
      </Ofis3dAppHintStyled>
    </Ofis3dAppStyled>
  )
}
