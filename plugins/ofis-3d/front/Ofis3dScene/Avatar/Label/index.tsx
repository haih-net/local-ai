import type React from 'react'
import { useEffect, useMemo } from 'react'

import {
  createOfis3dNameLabelTexture,
  OFIS3D_LABEL_CANVAS_HEIGHT,
} from './createNameLabelTexture'
import type { Ofis3dSceneAvatarLabelProps } from './interfaces'

/** Масштаб подписи: столько тайлов приходится на пиксель полотна одной строки. */
const LABEL_TILES_PER_PIXEL = 0.55 / OFIS3D_LABEL_CANVAS_HEIGHT

/** Зазор от макушки аватара до нижнего края подписи в тайлах. */
const LABEL_LIFT_TILES = 0.14

/**
 * Подпись имени над аватаром: спрайт с текстурой, нарисованной на canvas.
 * Видна через мебель (без проверки глубины), чтобы читалось, кто где стоит;
 * ширина плашки подстраивается под длину имени, длинные имена переносятся на
 * две строки, а у выбранного агента фон подписи акцентный.
 */
export const Ofis3dSceneAvatarLabel: React.FC<Ofis3dSceneAvatarLabelProps> = ({
  name,
  height,
  tileSize = 1,
  selected = false,
}) => {
  const texture = useMemo(
    () => createOfis3dNameLabelTexture({ name, selected }),
    [name, selected],
  )

  useEffect(
    () => () => {
      texture?.dispose()
    },
    [texture],
  )

  if (texture === null) {
    return null
  }

  const { width: canvasWidth, height: canvasHeight } = texture.image

  const spriteWidth = tileSize * canvasWidth * LABEL_TILES_PER_PIXEL
  const spriteHeight = tileSize * canvasHeight * LABEL_TILES_PER_PIXEL
  const spriteCenterY = height + tileSize * LABEL_LIFT_TILES + spriteHeight / 2

  return (
    <sprite
      name="ofis-3d-avatar-label"
      position={[0, spriteCenterY, 0]}
      scale={[spriteWidth, spriteHeight, 1]}
    >
      <spriteMaterial
        depthTest={false}
        map={texture}
        transparent
        toneMapped={false}
      />
    </sprite>
  )
}
