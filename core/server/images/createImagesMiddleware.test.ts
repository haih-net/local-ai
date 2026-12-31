// @vitest-environment node

import express from 'express'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'

import { createImagesMiddleware } from './createImagesMiddleware'
import { resolveGeneratedImagePath } from './resolveGeneratedImagePath'

interface TestServer {
  readonly url: string
  readonly close: () => Promise<void>
}

/** Поднимает express с middleware картинок на случайном порту. */
const startServer = async (rootDirectory: string): Promise<TestServer> => {
  const app = express()
  app.use('/images', createImagesMiddleware({ rootDirectory }))
  const server = createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as AddressInfo

  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  }
}

/** Готовит корень проекта с сохранённой картинкой 2000×1000. */
const prepareImages = async (): Promise<string> => {
  const rootDirectory = await mkdtemp(join(tmpdir(), 'local-ai-images-'))
  const directory = join(
    rootDirectory,
    'storage',
    'images',
    'generated',
    '2026',
    '12',
    '31',
  )

  await mkdir(directory, { recursive: true })
  await sharp({
    create: {
      width: 2000,
      height: 1000,
      channels: 3,
      background: { r: 200, g: 40, b: 40 },
    },
  })
    .png()
    .toFile(join(directory, 'sample.png'))

  return rootDirectory
}

describe('Раздача сохранённых картинок', () => {
  let rootDirectory: string
  let server: TestServer

  beforeAll(async () => {
    rootDirectory = await prepareImages()
    server = await startServer(rootDirectory)
  })

  afterAll(async () => {
    await server.close()
    await rm(rootDirectory, { recursive: true, force: true })
  })

  it('отдаёт исходную картинку по адресу /images/generated', async () => {
    const response = await fetch(
      `${server.url}/images/generated/2026/12/31/sample.png`,
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('image/png')

    const metadata = await sharp(
      Buffer.from(await response.arrayBuffer()),
    ).metadata()

    expect(metadata.width).toBe(2000)
    expect(metadata.height).toBe(1000)
  })

  it('уменьшает картинку до запрошенного размера с сохранением пропорций', async () => {
    const response = await fetch(
      `${server.url}/images/resized/middle/2026/12/31/sample.png`,
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('image/webp')

    const metadata = await sharp(
      Buffer.from(await response.arrayBuffer()),
    ).metadata()

    expect(metadata.width).toBe(800)
    expect(metadata.height).toBe(400)
  })

  it('не увеличивает картинку меньше запрошенного размера', async () => {
    const response = await fetch(
      `${server.url}/images/resized/big/2026/12/31/sample.png`,
    )

    expect(response.status).toBe(200)

    const metadata = await sharp(
      Buffer.from(await response.arrayBuffer()),
    ).metadata()

    expect(metadata.width).toBe(1600)
  })

  it('отвечает 404 на неизвестный размер и отсутствующий файл', async () => {
    const unknownSize = await fetch(
      `${server.url}/images/resized/huge/2026/12/31/sample.png`,
    )

    const missing = await fetch(
      `${server.url}/images/resized/middle/2026/12/31/missing.png`,
    )

    expect(unknownSize.status).toBe(404)
    expect(missing.status).toBe(404)
  })

  it('не выпускает запрос за пределы каталога генераций', async () => {
    const traversal = await fetch(
      `${server.url}/images/generated/%2e%2e%2f%2e%2e%2fknowledges%2fshared%2fformat.md`,
    )

    expect(traversal.status).toBe(404)
    expect(
      resolveGeneratedImagePath(
        rootDirectory,
        '../../knowledges/shared/format.md',
      ),
    ).toBeNull()
    expect(resolveGeneratedImagePath(rootDirectory, '/etc/passwd')).toBeNull()
  })
})
