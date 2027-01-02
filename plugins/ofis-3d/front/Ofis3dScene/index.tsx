import { Canvas } from '@react-three/fiber'
import type React from 'react'
import { useMemo } from 'react'

import {
  createOfis3dOfficeLayout,
  resolveOfis3dSceneZoom,
} from '../layout/officeLayout'
import { Ofis3dSceneContent } from './Content'
import type { Ofis3dSceneProps } from './interfaces'
import { Ofis3dSceneFallbackStyled, Ofis3dSceneStyled } from './index.styles'

/** Позиция камеры по диагонали куба: классический изометрический ракурс. */
const CAMERA_POSITION: readonly [number, number, number] = [12, 12, 12]

/**
 * Показывает изометрическую сцену офиса: ортокамера, ровный свет, комната
 * под всех агентов компании, стол и аватар с подписью у каждого. Клик по
 * аватару выбирает его, клик по полу ведёт выбранного, двойной клик по
 * аватару открывает диалог; камера вращается перетаскиванием и приближается
 * колесом. Сцена перерисовывается только при движениях и управлении.
 */
export const Ofis3dScene: React.FC<Ofis3dSceneProps> = ({
  agents,
  selectedAgentId = null,
  onSelectAgent,
  onOpenAgent,
  office,
}) => {
  const resolvedOffice = useMemo(
    () => office ?? createOfis3dOfficeLayout(agents.map((agent) => agent.id)),
    [agents, office],
  )

  const zoom = resolveOfis3dSceneZoom(resolvedOffice.room)

  return (
    <Ofis3dSceneStyled>
      <Canvas
        camera={{
          position: [...CAMERA_POSITION],
          zoom,
          near: 0.1,
          far: 200,
        }}
        dpr={[1, 2]}
        fallback={
          <Ofis3dSceneFallbackStyled role="alert">
            Сцена недоступна: браузер не поддерживает WebGL.
          </Ofis3dSceneFallbackStyled>
        }
        frameloop="demand"
        orthographic
      >
        <Ofis3dSceneContent
          agents={agents}
          office={resolvedOffice}
          zoom={zoom}
          selectedAgentId={selectedAgentId}
          onSelectAgent={onSelectAgent}
          onOpenAgent={onOpenAgent}
        />
      </Canvas>
    </Ofis3dSceneStyled>
  )
}
