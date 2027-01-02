import type { Ofis3dRoomLayout, Ofis3dVec3 } from '../../layout/interfaces'

/** Параметры обработчика кликов сцены: пол, аватары и двойной клик по агенту. */
export interface Ofis3dScenePointerProps {
  /** Раскладка комнаты: по ней луч привязывается к тайлу пола. */
  readonly layout: Ofis3dRoomLayout
  /** Вызывается с центром тайла, по которому кликнули мимо аватаров. */
  readonly onPickFloor: (point: Ofis3dVec3) => void
  /** Вызывается с id агента, по аватару которого кликнули. */
  readonly onPickAgent?: (agentId: string) => void
  /** Вызывается с id агента, по которому сделали двойной клик. */
  readonly onOpenAgent?: (agentId: string) => void
}
