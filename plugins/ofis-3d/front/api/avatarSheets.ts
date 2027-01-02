import { OFIS3D_AVATAR_SHEETS_BASE_URL } from '../defaults'
import type { Ofis3dAvatarClip } from '../animation/interfaces'
import type {
  Ofis3dAvatarSheet,
  Ofis3dAvatarSheetEntry,
  Ofis3dAvatarSheetOptions,
} from './interfaces'

/** Манифест спрайт-листов, загруженный один раз на вкладку. */
let manifestPromise: Promise<readonly Ofis3dAvatarSheetEntry[]> | null = null

/**
 * Загружает манифест спрайт-листов `…/sheets/index.json` (его пишет
 * `sheet.mjs`). Файла нет или он битый — пустой список: сцена просто покажет
 * GLB-модели. Манифест запрашивается один раз и кешируется.
 */
export const loadOfis3dAvatarSheetManifest = (
  baseUrl: string = OFIS3D_AVATAR_SHEETS_BASE_URL,
): Promise<readonly Ofis3dAvatarSheetEntry[]> => {
  manifestPromise ??= (async (): Promise<readonly Ofis3dAvatarSheetEntry[]> => {
    try {
      const response = await fetch(`${baseUrl}/index.json`)

      if (!response.ok) {
        return []
      }

      const parsed: unknown = await response.json()

      if (parsed === null || typeof parsed !== 'object') {
        return []
      }

      const sheets = (parsed as { sheets?: unknown }).sheets

      return Array.isArray(sheets)
        ? (sheets as readonly Ofis3dAvatarSheetEntry[])
        : []
    } catch {
      return []
    }
  })()

  return manifestPromise
}

/**
 * Ищет спрайт-лист агента под клип: сначала лист самого клипа, затем лист
 * покоя (чтобы аватар с одним листом всё равно двигался), иначе `null` —
 * сцена берёт GLB-модель. Полоса, число кадров и темп берутся из манифеста.
 */
export const resolveOfis3dAvatarSheet = async (
  agentId: string,
  clip: Ofis3dAvatarClip,
  options: Ofis3dAvatarSheetOptions = {},
): Promise<Ofis3dAvatarSheet | null> => {
  const entries = await loadOfis3dAvatarSheetManifest(options.baseUrl)
  const own = entries.find(
    (entry) => entry.agentId === agentId && entry.clip === clip,
  )

  const idle =
    own ??
    (clip === 'idle'
      ? undefined
      : entries.find(
          (entry) => entry.agentId === agentId && entry.clip === 'idle',
        ))

  if (idle === undefined) {
    return null
  }

  return { url: idle.sheet, frames: idle.frames, fps: idle.fps }
}

/** Сбрасывает кеш манифеста: нужен тестам. */
export const resetOfis3dAvatarSheetCache = (): void => {
  manifestPromise = null
}
