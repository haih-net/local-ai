import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import type { AvatarSheetEntry } from './interfaces'

/** Путь к манифесту спрайт-листов относительно корня проекта. */
const manifestPath = (rootDirectory: string): string =>
  resolve(
    rootDirectory,
    'storage',
    'images',
    'generated',
    'avatars',
    'sheets',
    'index.json',
  )

/**
 * Читает манифест спрайт-листов аватаров. Файла нет или он битый — отдаёт
 * пустой список: технический раздел должен открываться всегда.
 */
export const readAvatarSheets = async (
  rootDirectory: string,
): Promise<readonly AvatarSheetEntry[]> => {
  try {
    const raw = await readFile(manifestPath(rootDirectory), 'utf8')
    const parsed: unknown = JSON.parse(raw)

    if (parsed === null || typeof parsed !== 'object') {
      return []
    }

    const sheets = (parsed as { sheets?: unknown }).sheets

    return Array.isArray(sheets) ? (sheets as AvatarSheetEntry[]) : []
  } catch {
    return []
  }
}
