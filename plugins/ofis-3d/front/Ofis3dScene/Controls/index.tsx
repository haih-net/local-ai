import type React from 'react'

import { useOrbitControls } from '../hooks/useOrbitControls'
import type { Ofis3dSceneControlsProps } from './interfaces'

/**
 * Включает орбиту и зум камеры сцены. Собственной разметки не имеет:
 * живёт внутри `Canvas` и управляет камерой three.
 */
export const Ofis3dSceneControls: React.FC<Ofis3dSceneControlsProps> = ({
  target,
  zoom,
}) => {
  useOrbitControls(target, zoom)

  return null
}
