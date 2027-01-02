import type React from 'react'
import { Suspense, useCallback, useMemo, useState } from 'react'

import type { Ofis3dVec3 } from '../../layout/interfaces'
import { OFIS3D_AVATAR_SPEED_TILES_PER_SECOND } from '../../motion/avatarMotion'
import { OFIS3D_PALETTE } from '../../palette'
import { Ofis3dSceneAvatar } from '../Avatar'
import { Ofis3dSceneControls } from '../Controls'
import { Ofis3dSceneDesk } from '../Desk'
import { Ofis3dSceneMarker } from '../Marker'
import { Ofis3dScenePointer } from '../Pointer'
import { Ofis3dSceneRoom } from '../Room'
import type { Ofis3dSceneContentProps } from './interfaces'

/** Цели движения агентов: id агента → тайл, куда он идёт. */
type Ofis3dTargets = Readonly<Record<string, Ofis3dVec3>>

/**
 * Наполняет канвас сцены: ровный свет без теней, фон, орбитальное управление,
 * комната под всех агентов, их столы, аватары с подписями и маркер цели.
 * Клик по аватару выбирает его, клик по полу ведёт выбранного, двойной клик
 * по аватару открывает диалог. Разметки в DOM не создаёт.
 */
export const Ofis3dSceneContent: React.FC<Ofis3dSceneContentProps> = ({
  agents,
  office,
  zoom,
  selectedAgentId = null,
  onSelectAgent,
  onOpenAgent,
}) => {
  const [targets, setTargets] = useState<Ofis3dTargets>({})
  const agentById = useMemo(
    () => new Map(agents.map((agent) => [agent.id, agent])),
    [agents],
  )

  /** Ведёт выбранного агента к тайлу; без выбранного клик по полу ничего не делает. */
  const handlePickFloor = useCallback(
    (point: Ofis3dVec3): void => {
      if (selectedAgentId === null) {
        return
      }

      setTargets((current) => ({ ...current, [selectedAgentId]: point }))
    },
    [selectedAgentId],
  )

  /** Убирает цель и маркер, когда агент дошёл до точки. */
  const handleArrive = useCallback((agentId: string): void => {
    setTargets((current) => {
      if (!(agentId in current)) {
        return current
      }

      const next = { ...current }

      delete next[agentId]

      return next
    })
  }, [])

  const arriveHandlers = useMemo(
    () =>
      new Map(
        agents.map((agent) => [agent.id, (): void => handleArrive(agent.id)]),
      ),
    [agents, handleArrive],
  )

  const avatarSpeed =
    office.room.tileSize * OFIS3D_AVATAR_SPEED_TILES_PER_SECOND

  const selectedTarget =
    selectedAgentId === null ? null : (targets[selectedAgentId] ?? null)

  return (
    <>
      <color attach="background" args={[OFIS3D_PALETTE.background]} />
      <ambientLight intensity={2.4} name="ofis-3d-ambient-light" />
      <directionalLight
        intensity={1.1}
        name="ofis-3d-sun-light"
        position={[6, 10, 6]}
      />
      <Ofis3dSceneControls target={office.room.focus} zoom={zoom} />
      <Ofis3dScenePointer
        layout={office.room}
        onPickFloor={handlePickFloor}
        onPickAgent={onSelectAgent}
        onOpenAgent={onOpenAgent}
      />
      <Ofis3dSceneRoom layout={office.room} />
      {office.workplaces.map((workplace) => (
        <Ofis3dSceneDesk
          key={`desk:${workplace.agentId}`}
          position={workplace.deskPosition}
          size={workplace.deskSize}
        />
      ))}
      {office.workplaces.map((workplace) => {
        const agent = agentById.get(workplace.agentId)

        if (agent === undefined) {
          return null
        }

        return (
          <Suspense key={agent.id} fallback={null}>
            <Ofis3dSceneAvatar
              agentId={agent.id}
              name={agent.name}
              avatarUrl={agent.avatarUrl}
              height={office.room.avatarHeight}
              tileSize={office.room.tileSize}
              position={workplace.seatPosition}
              selected={selectedAgentId === agent.id}
              target={targets[agent.id] ?? null}
              speed={avatarSpeed}
              onArrive={arriveHandlers.get(agent.id)}
            />
          </Suspense>
        )
      })}
      {selectedTarget === null ? null : (
        <Ofis3dSceneMarker
          position={selectedTarget}
          tileSize={office.room.tileSize}
        />
      )}
    </>
  )
}
