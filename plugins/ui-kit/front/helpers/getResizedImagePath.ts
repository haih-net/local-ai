import type { ImageSize } from './interfaces'

const GENERATED_MARKER = '/images/generated/'
const STORAGE_MARKER = '/storage/images/generated/'

/** Отделяет путь внутри storage/images/generated от внешних адресов и чужих путей. */
const extractGeneratedPath = (path: string): string | null => {
  const marker = path.includes(STORAGE_MARKER)
    ? STORAGE_MARKER
    : GENERATED_MARKER

  const markerIndex = path.indexOf(marker)

  if (markerIndex < 0) {
    return null
  }

  const relativePath = path
    .slice(markerIndex + marker.length)
    .replace(/^\/+/, '')

  return relativePath.length === 0 ? null : relativePath
}

/**
 * Строит адрес уменьшенной копии сохранённой картинки.
 * Внешние ссылки и пути вне `storage/images/generated` возвращаются без изменений.
 */
export const getResizedImagePath = (
  path: string,
  size: ImageSize = 'middle',
): string => {
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:')) {
    return path
  }

  const generatedPath = extractGeneratedPath(path)

  if (generatedPath === null) {
    return path
  }

  const encodedPath = generatedPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')

  return `/images/resized/${size}/${encodedPath}`
}
