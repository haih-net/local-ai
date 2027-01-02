/** Координаты указателя в пикселях окна — для сравнения нажатия и отпускания. */
export interface Ofis3dPointerSample {
  readonly x: number
  readonly y: number
}

/** Точка на полу в мировых координатах: X и Z пересечения луча с плоскостью пола. */
export interface Ofis3dFloorPoint {
  readonly x: number
  readonly z: number
}
