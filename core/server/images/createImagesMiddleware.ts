import { stat } from 'node:fs/promises'
import type { RequestHandler, Response } from 'express'

import { imageContentType } from './imageContentType'
import type { ImagesMiddlewareOptions, StoredImageSize } from './interfaces'
import { resolveGeneratedImagePath } from './resolveGeneratedImagePath'
import { isStoredImageSize, resizeStoredImage } from './resizeStoredImage'

/** Кеширование результата на сутки: имя файла не содержит хеша содержимого. */
const CACHE_CONTROL = 'public, max-age=86400'

/** Разбирает адрес картинки: размер ресайза и путь внутри `storage/images/generated`. */
const parseImageRequest = (
  requestPath: string,
): { readonly size: StoredImageSize; readonly imagePath: string } | null => {
  const resized = requestPath.match(/^\/resized\/([^/]+)\/(.+)$/)

  if (resized !== null) {
    const [, size, imagePath] = resized

    if (
      size === undefined ||
      imagePath === undefined ||
      !isStoredImageSize(size)
    ) {
      return null
    }

    return { size, imagePath }
  }

  const generated = requestPath.match(/^\/generated\/(.+)$/)

  if (generated !== null) {
    const [, imagePath] = generated

    if (imagePath === undefined) {
      return null
    }

    return { size: 'origin', imagePath }
  }

  return null
}

/** Отправляет ошибку раздачи картинок в едином формате. */
const sendError = (
  response: Response,
  status: number,
  message: string,
): void => {
  response.status(status).type('text/plain').send(message)
}

/**
 * Раздаёт сохранённые картинки из `storage/images/generated` как есть
 * и уменьшенные копии по адресам `/images/resized/<размер>/<путь>`.
 */
export const createImagesMiddleware = (
  options: ImagesMiddlewareOptions,
): RequestHandler => {
  const { rootDirectory } = options

  return async (request, response, next) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      next()
      return
    }

    let requestPath: string

    try {
      requestPath = decodeURIComponent(request.path)
    } catch {
      sendError(response, 400, 'Некорректный адрес картинки')
      return
    }

    const parsed = parseImageRequest(requestPath)

    if (parsed === null) {
      sendError(response, 404, 'Картинка не найдена')
      return
    }

    const filePath = resolveGeneratedImagePath(rootDirectory, parsed.imagePath)

    if (filePath === null) {
      sendError(response, 404, 'Картинка не найдена')
      return
    }

    try {
      const fileInfo = await stat(filePath)

      if (!fileInfo.isFile()) {
        sendError(response, 404, 'Картинка не найдена')
        return
      }
    } catch {
      sendError(response, 404, 'Картинка не найдена')
      return
    }

    try {
      response.setHeader('Cache-Control', CACHE_CONTROL)

      if (request.method === 'HEAD') {
        response.type(imageContentType(filePath))
        response.status(200).end()
        return
      }

      const { data, contentType } = await resizeStoredImage(
        filePath,
        parsed.size,
      )

      response.type(contentType)
      response.status(200).send(data)
    } catch (error) {
      sendError(
        response,
        500,
        error instanceof Error
          ? error.message
          : 'Не удалось подготовить картинку',
      )
    }
  }
}
