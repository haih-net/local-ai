import type { StorybookConfig } from '@storybook/react-vite'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

/** Корень раздачи: те же файлы, что отдаёт middleware `/images` приложения. */
const IMAGES_ROOT = path.resolve(
  fileURLToPath(new URL('../storage/images/generated', import.meta.url)),
)

/** Типы файлов, которые истории берут из `/images/generated`. */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}

/**
 * Раздаёт `/images/generated` в Storybook: в приложении это делает
 * middleware ядра, а у Storybook своего сервера картинок нет.
 */
const storybookImagesPlugin = (): Plugin => ({
  name: 'local-ai:storybook-images',
  configureServer(server) {
    server.middlewares.use('/images/generated', (request, response, next) => {
      let requestPath: string

      try {
        requestPath = decodeURIComponent(
          (request.url ?? '').split('?')[0] ?? '',
        )
      } catch {
        next()

        return
      }

      const filePath = path.join(IMAGES_ROOT, requestPath)

      if (!filePath.startsWith(IMAGES_ROOT)) {
        next()

        return
      }

      stat(filePath)
        .then((info) => {
          if (!info.isFile()) {
            next()

            return
          }

          response.setHeader(
            'Content-Type',
            CONTENT_TYPES[path.extname(filePath)] ?? 'application/octet-stream',
          )
          response.setHeader('Cache-Control', 'public, max-age=60')
          createReadStream(filePath).pipe(response)
        })
        .catch(next)
    })
  },
})

const config: StorybookConfig = {
  stories: ['../plugins/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  viteFinal: (viteConfig) => {
    viteConfig.plugins = [
      ...(viteConfig.plugins ?? []),
      storybookImagesPlugin(),
    ]

    return viteConfig
  },
}

export default config
