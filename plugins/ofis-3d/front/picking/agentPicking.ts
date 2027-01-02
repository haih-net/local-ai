import type { Object3D } from 'three'

/** Ключ в `userData` группы аватара: по нему raycast узнаёт, по кому кликнули. */
export const OFIS3D_AGENT_USER_DATA_KEY = 'ofis3dAgentId'

/**
 * Ищет идентификатор агента в узле сцены или его родителях: клик по модели,
 * кольцу подсветки и подписи имени относится к одному аватару.
 */
export const readOfis3dAgentId = (
  object: Object3D | null | undefined,
): string | null => {
  let current: Object3D | null = object ?? null

  while (current !== null) {
    const value: unknown = current.userData[OFIS3D_AGENT_USER_DATA_KEY]

    if (typeof value === 'string') {
      return value
    }

    current = current.parent
  }

  return null
}
