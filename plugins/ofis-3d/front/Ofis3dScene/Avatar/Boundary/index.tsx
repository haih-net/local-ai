import { Component } from 'react'

import { OFIS3D_PALETTE } from '../../../palette'
import type {
  Ofis3dSceneAvatarBoundaryProps,
  Ofis3dSceneAvatarBoundaryState,
} from './interfaces'

/** Доля роста аватара под радиус и длину заглушки-капсулы. */
const FALLBACK_RADIUS_RATIO = 0.18
const FALLBACK_LENGTH_RATIO = 0.5

/**
 * Страхует сцену от падения, если GLB-модель аватара не загрузилась или
 * повреждена: вместо ошибки показывает простую капсулу-заглушку в рост
 * аватара, остальные агенты и комната продолжают работать.
 */
export class Ofis3dSceneAvatarBoundary extends Component<
  Ofis3dSceneAvatarBoundaryProps,
  Ofis3dSceneAvatarBoundaryState
> {
  state: Ofis3dSceneAvatarBoundaryState = { failed: false }

  /** Переводит границу в состояние заглушки при ошибке загрузки модели. */
  static getDerivedStateFromError(): Ofis3dSceneAvatarBoundaryState {
    return { failed: true }
  }

  /** Показывает модель, а после ошибки — капсулу-заглушку в рост аватара. */
  render(): React.ReactNode {
    if (this.state.failed) {
      const { height } = this.props

      return (
        <mesh name="ofis-3d-avatar-fallback" position={[0, height / 2, 0]}>
          <capsuleGeometry
            args={[
              height * FALLBACK_RADIUS_RATIO,
              height * FALLBACK_LENGTH_RATIO,
              6,
              12,
            ]}
          />
          <meshLambertMaterial color={OFIS3D_PALETTE.avatarFallback} />
        </mesh>
      )
    }

    return this.props.children
  }
}
