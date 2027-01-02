import { DEFAULT_OFIS3D_AVATAR_URL } from './defaults'
import type { Ofis3dSceneAgent } from './interfaces'

/** Готовые GLB-модели 3D-мастера из `storage/images/generated`: по одной на роль. */
const MOCK_AVATAR_URLS = [
  '/images/generated/2027/01/01/avatar-developer-flux3klein-96px-rig.glb',
  '/images/generated/2027/01/01/avatar-cto-zimage-96px-rig.glb',
  '/images/generated/2027/01/01/avatar-hr-flux3klein-96px-rig.glb',
  '/images/generated/2027/01/01/avatar-pm-flux3klein-96px-rig.glb',
] as const

/** Мок-агенты для историй и тестов сцены: четыре роли с готовыми GLB. */
export const OFIS3D_MOCK_AGENTS: readonly Ofis3dSceneAgent[] = [
  { id: 'cto', name: 'CTO', avatarUrl: MOCK_AVATAR_URLS[1] },
  { id: 'hr', name: 'HR', avatarUrl: MOCK_AVATAR_URLS[2] },
  {
    id: 'developer',
    name: 'Фронтенд-программист',
    avatarUrl: MOCK_AVATAR_URLS[0],
  },
  { id: 'pm', name: 'Продакт-менеджер', avatarUrl: MOCK_AVATAR_URLS[3] },
]

/** Собирает мок-список агентов на сцену: имена и аватары по кругу из готовых GLB. */
export const createOfis3dMockAgents = (
  count: number,
): readonly Ofis3dSceneAgent[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `agent-${index + 1}`,
    name: `Агент ${index + 1}`,
    avatarUrl:
      MOCK_AVATAR_URLS[index % MOCK_AVATAR_URLS.length] ??
      DEFAULT_OFIS3D_AVATAR_URL,
  }))
