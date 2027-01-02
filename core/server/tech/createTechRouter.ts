import { Router } from 'express'

import type { TechRouterOptions } from './interfaces'
import { readAvatarSheets } from './readAvatarSheets'
import { renderAvatarSheetsPage } from './renderAvatarSheetsPage'

/**
 * Технический раздел ядра: служебные страницы для проверки артефактов пайплайна.
 * Сейчас это `/tech/avatars` — предпросмотр спрайт-листов кадровой анимации
 * аватаров; страница читает манифест из `storage/images/generated/avatars/sheets`.
 */
export const createTechRouter = (options: TechRouterOptions): Router => {
  const router = Router()

  router.get('/avatars', async (_request, response) => {
    const entries = await readAvatarSheets(options.rootDirectory)

    response
      .type('text/html; charset=utf-8')
      .send(renderAvatarSheetsPage(entries))
  })

  return router
}
