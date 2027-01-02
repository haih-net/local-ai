import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { OrthographicCamera } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

import type { Ofis3dVec3 } from '../../layout/interfaces'

/** Пределы приближения ортокамеры: от общего плана большой комнаты до крупного аватара. */
const MIN_ZOOM = 16
const MAX_ZOOM = 200

/** Пределы наклона камеры: не даём уйти под пол и заглянуть строго сверху. */
const MIN_POLAR_ANGLE = 0.5
const MAX_POLAR_ANGLE = 1.25

/**
 * Подключает орбитальное вращение и зум ортокамеры к канвасу сцены.
 * Демпфирование выключено: сцена перерисовывается только по событию
 * управления (`frameloop="demand"`), лишних кадров нет. Если передан зум
 * комнаты, камера подстраивает приближение под размер офиса — так все агенты
 * помещаются в окно без ручного зума.
 */
export const useOrbitControls = (target: Ofis3dVec3, zoom?: number): void => {
  const camera = useThree((state) => state.camera)
  const domElement = useThree((state) => state.gl.domElement)
  const invalidate = useThree((state) => state.invalidate)
  const [targetX, targetY, targetZ] = target

  useEffect(() => {
    const controls = new OrbitControls(camera, domElement)

    controls.target.set(targetX, targetY, targetZ)
    controls.enablePan = false
    controls.enableDamping = false
    controls.rotateSpeed = 0.6
    controls.zoomSpeed = 0.8
    controls.minZoom = MIN_ZOOM
    controls.maxZoom = MAX_ZOOM
    controls.minPolarAngle = MIN_POLAR_ANGLE
    controls.maxPolarAngle = MAX_POLAR_ANGLE

    if (zoom !== undefined && camera instanceof OrthographicCamera) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }

    controls.update()

    /** Перерисовывает сцену после очередного движения камеры или зума. */
    const handleChange = (): void => {
      invalidate()
    }

    controls.addEventListener('change', handleChange)

    return () => {
      controls.removeEventListener('change', handleChange)
      controls.dispose()
    }
  }, [camera, domElement, invalidate, targetX, targetY, targetZ, zoom])
}
