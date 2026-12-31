import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import sharp from 'sharp'

import { imageContentType } from './imageContentType'
import type { StoredImageSize, StoredImageResult } from './interfaces'

/** Предельные размеры сторон для каждого размера картинки в пикселях. */
export const STORED_IMAGE_LIMITS: Record<StoredImageSize, number | null> = {
  thumb: 160,
  small: 320,
  middle: 800,
  big: 1600,
  origin: null,
}

/** Форматы, которые не уменьшаются: вектор и анимация теряют смысл при пересборке. */
const NOT_RESIZED_EXTENSIONS = new Set(['.svg', '.gif'])

/** Качество уменьшенных копий: они показываются в интерфейсе, а не печатаются. */
const RESIZED_WEBP_QUALITY = 82

/** Проверяет, что запрошенный размер картинки поддерживается. */
export const isStoredImageSize = (value: string): value is StoredImageSize =>
  Object.hasOwn(STORED_IMAGE_LIMITS, value)

/** Читает картинку и уменьшает её до заданного размера; копии отдаются в WebP. */
export const resizeStoredImage = async (
  filePath: string,
  size: StoredImageSize,
): Promise<StoredImageResult> => {
  const original = await readFile(filePath)
  const limit = STORED_IMAGE_LIMITS[size]
  const extension = extname(filePath).toLowerCase()

  if (limit === null || NOT_RESIZED_EXTENSIONS.has(extension)) {
    return { data: original, contentType: imageContentType(filePath) }
  }

  const data = await sharp(original)
    .rotate()
    .resize({
      width: limit,
      height: limit,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: RESIZED_WEBP_QUALITY })
    .toBuffer()

  return { data, contentType: 'image/webp' }
}
