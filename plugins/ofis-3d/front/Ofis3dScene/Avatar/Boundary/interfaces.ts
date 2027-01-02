import type { ReactNode } from 'react'

/** Параметры границы ошибок вокруг GLB-модели аватара. */
export interface Ofis3dSceneAvatarBoundaryProps {
  /** Модель аватара, которая может не загрузиться. */
  readonly children: ReactNode
  /** Рост аватара: по нему строится заглушка, если модель не загрузилась. */
  readonly height: number
}

/** Состояние границы: упала ли загрузка модели. */
export interface Ofis3dSceneAvatarBoundaryState {
  readonly failed: boolean
}
