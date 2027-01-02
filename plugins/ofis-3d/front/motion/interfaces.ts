/** Точка пола в мировых координатах: X и Z, высота не нужна — аватар стоит на полу. */
export type Ofis3dFloorPoint = readonly [number, number]

/** Состояние аватара на полу: где стоит, куда повёрнут и идёт ли к цели. */
export interface Ofis3dAvatarMotion {
  /** Текущая точка пола под ногами аватара. */
  readonly position: Ofis3dFloorPoint
  /** Поворот вокруг оси Y в радианах: модель смотрит лицом вдоль +Z. */
  readonly facing: number
  /** Идёт ли аватар к цели; в покое ложь. */
  readonly moving: boolean
}
