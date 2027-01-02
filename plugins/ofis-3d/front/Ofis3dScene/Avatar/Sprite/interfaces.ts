import type { Ofis3dAvatarClip } from '../../../animation/interfaces'
import type { Ofis3dAvatarSheet } from '../../../api/interfaces'

/** Параметры спрайт-аватара: полоса кадров из манифеста, рост и клип. */
export interface Ofis3dSceneAvatarSpriteProps {
  /** Найденный лист: адрес полосы, число кадров и темп (из манифеста `sheet.mjs`). */
  readonly sheet: Ofis3dAvatarSheet
  /** Клип, кадры которого играет спрайт. */
  readonly clip: Ofis3dAvatarClip
  /** Рост аватара в мировых единицах: полоса растягивается в квадрат такого размера. */
  readonly height: number
}
