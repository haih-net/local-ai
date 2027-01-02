import { DEFAULT_OFIS3D_AVATAR_URL, OFIS3D_AVATARS_BASE_URL } from '../defaults'
import type { Ofis3dAgent } from '../interfaces'
import type { Ofis3dAvatarUrlOptions, Ofis3dResolvedAgent } from './interfaces'

/** Уже проверенные адреса аватаров: повторный HEAD по тому же адресу не нужен. */
const resolvedAvatarUrls = new Map<string, Promise<string>>()

/** Собирает адрес аватара агента по маске id: `<baseUrl>/<agentId>.glb`. */
export const createOfis3dAvatarUrl = (
  agentId: string,
  baseUrl: string,
): string => `${baseUrl}/${encodeURIComponent(agentId)}.glb`

/** Проверяет HEAD-запросом, что GLB агента есть на раздаче; иначе отдаёт фолбэк. */
const probeOfis3dAvatarUrl = async (
  candidate: string,
  fallbackUrl: string,
): Promise<string> => {
  try {
    const response = await fetch(candidate, { method: 'HEAD' })

    return response.ok ? candidate : fallbackUrl
  } catch {
    return fallbackUrl
  }
}

/**
 * Отдаёт рабочий адрес аватара агента: свой GLB, если файл уже сгенерирован,
 * иначе общий фолбэк. Результат запоминается, чтобы не дёргать раздачу
 * повторно при каждом обновлении списка агентов.
 */
export const resolveOfis3dAvatarUrl = (
  agentId: string,
  options: Ofis3dAvatarUrlOptions = {},
): Promise<string> => {
  const baseUrl = options.baseUrl ?? OFIS3D_AVATARS_BASE_URL
  const fallbackUrl = options.fallbackUrl ?? DEFAULT_OFIS3D_AVATAR_URL
  const candidate = createOfis3dAvatarUrl(agentId, baseUrl)
  const cacheKey = `${candidate}|${fallbackUrl}`
  const cached = resolvedAvatarUrls.get(cacheKey)

  if (cached !== undefined) {
    return cached
  }

  const resolved = probeOfis3dAvatarUrl(candidate, fallbackUrl)

  resolvedAvatarUrls.set(cacheKey, resolved)

  return resolved
}

/** Проставляет каждому агенту рабочий адрес аватара, сохраняя порядок списка. */
export const resolveOfis3dAvatarUrls = (
  agents: readonly Ofis3dAgent[],
  options: Ofis3dAvatarUrlOptions = {},
): Promise<readonly Ofis3dResolvedAgent[]> =>
  Promise.all(
    agents.map(async (agent) => ({
      ...agent,
      avatarUrl: await resolveOfis3dAvatarUrl(agent.id, options),
    })),
  )

/** Сбрасывает кеш проверенных адресов: нужен тестам и перезагрузке списка. */
export const resetOfis3dAvatarUrlCache = (): void => {
  resolvedAvatarUrls.clear()
}
