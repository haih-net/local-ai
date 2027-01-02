/** Агент компании, которого 3D-офис ставит на сцену: идентификатор и имя. */
export interface Ofis3dAgent {
  readonly id: string
  readonly name: string
}

/** Агент на сцене 3D-офиса: идентификатор, имя для подписи и рабочий адрес GLB-аватара. */
export interface Ofis3dSceneAgent extends Ofis3dAgent {
  readonly avatarUrl: string
}
