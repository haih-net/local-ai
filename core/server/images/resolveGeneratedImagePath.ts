import { isAbsolute, relative, resolve, sep } from 'node:path'

/** Возвращает абсолютный путь к сохранённой картинке; `null`, если путь выводит за каталог генераций. */
export const resolveGeneratedImagePath = (
  rootDirectory: string,
  imagePath: string,
): string | null => {
  if (imagePath.length === 0 || imagePath.includes('\0')) {
    return null
  }

  const imagesRoot = resolve(rootDirectory, 'storage', 'images', 'generated')
  const absolutePath = resolve(imagesRoot, imagePath)
  const relativePath = relative(imagesRoot, absolutePath)

  if (
    relativePath.length === 0 ||
    relativePath === '..' ||
    relativePath.startsWith(`..${sep}`) ||
    isAbsolute(relativePath)
  ) {
    return null
  }

  return absolutePath
}
