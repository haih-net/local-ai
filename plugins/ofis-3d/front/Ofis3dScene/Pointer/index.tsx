import { useThree } from '@react-three/fiber'
import type React from 'react'
import { useEffect } from 'react'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'

import type { Ofis3dPointerSample } from '../../picking/interfaces'
import { readOfis3dAgentId } from '../../picking/agentPicking'
import {
  OFIS3D_FLOOR_PLANE_Y,
  isOfis3dClick,
  pickOfis3dFloorTile,
} from '../../picking/floorPicking'
import type { Ofis3dScenePointerProps } from './interfaces'

/** Нормаль плоскости пола: пол горизонтален, смотрит вверх. */
const FLOOR_NORMAL = new Vector3(0, 1, 0)

/**
 * Ловит клики сцены и разводит их по цели: клик по аватару выбирает его,
 * двойной клик по аватару открывает диалог, клик по полу отдаёт тайл для
 * движения выбранного. Перетаскивание мышью (орбита камеры) не считается
 * кликом — клик отличается от драга по смещению указателя. Собственной
 * разметки не имеет: живёт внутри `Canvas`.
 */
export const Ofis3dScenePointer: React.FC<Ofis3dScenePointerProps> = ({
  layout,
  onPickFloor,
  onPickAgent,
  onOpenAgent,
}) => {
  const camera = useThree((state) => state.camera)
  const domElement = useThree((state) => state.gl.domElement)
  const scene = useThree((state) => state.scene)

  useEffect(() => {
    const raycaster = new Raycaster()
    const floorPlane = new Plane(FLOOR_NORMAL, -OFIS3D_FLOOR_PLANE_Y)
    const pointer = new Vector2()
    const hitPoint = new Vector3()
    let down: Ofis3dPointerSample | null = null

    /** Переводит точку экрана в луч из камеры; ложь — если канвас ещё без размера. */
    const castRay = (clientX: number, clientY: number): boolean => {
      const rect = domElement.getBoundingClientRect()

      if (rect.width === 0 || rect.height === 0) {
        return false
      }

      pointer.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      )
      raycaster.setFromCamera(pointer, camera)

      return true
    }

    /** Ищет агента в первой геометрии под лучом: модель, кольцо и подпись — одна группа. */
    const pickAgent = (): string | null => {
      const [firstHit] = raycaster.intersectObjects(scene.children, true)

      return readOfis3dAgentId(firstHit?.object ?? null)
    }

    /** Запоминает нажатие левой кнопки, чтобы потом отличить клик от драга. */
    const handlePointerDown = (event: PointerEvent): void => {
      if (event.button !== 0) {
        return
      }

      down = { x: event.clientX, y: event.clientY }
    }

    /** На коротком клике отдаёт аватара, а если мимо — тайл пола под лучом. */
    const handlePointerUp = (event: PointerEvent): void => {
      const start = down

      down = null

      if (
        event.button !== 0 ||
        !start ||
        !isOfis3dClick(start, { x: event.clientX, y: event.clientY })
      ) {
        return
      }

      if (!castRay(event.clientX, event.clientY)) {
        return
      }

      const agentId = pickAgent()

      if (agentId !== null) {
        onPickAgent?.(agentId)

        return
      }

      if (!raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
        return
      }

      onPickFloor(pickOfis3dFloorTile({ x: hitPoint.x, z: hitPoint.z }, layout))
    }

    /** На двойном клике открывает диалог с агентом под указателем. */
    const handleDoubleClick = (event: MouseEvent): void => {
      if (event.button !== 0 || !castRay(event.clientX, event.clientY)) {
        return
      }

      const agentId = pickAgent()

      if (agentId !== null) {
        onOpenAgent?.(agentId)
      }
    }

    domElement.addEventListener('pointerdown', handlePointerDown)
    domElement.addEventListener('pointerup', handlePointerUp)
    domElement.addEventListener('dblclick', handleDoubleClick)

    return () => {
      domElement.removeEventListener('pointerdown', handlePointerDown)
      domElement.removeEventListener('pointerup', handlePointerUp)
      domElement.removeEventListener('dblclick', handleDoubleClick)
    }
  }, [camera, domElement, layout, onOpenAgent, onPickAgent, onPickFloor, scene])

  return null
}
