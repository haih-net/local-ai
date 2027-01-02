// @vitest-environment node

import express from 'express'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createTechRouter } from './createTechRouter'
import { readAvatarSheets } from './readAvatarSheets'
import { renderAvatarSheetsPage } from './renderAvatarSheetsPage'
import type { AvatarSheetEntry } from './interfaces'

const sampleEntry: AvatarSheetEntry = {
  id: 'developer-walk',
  name: 'developer',
  agentId: 'f685e3e2-6e34-42e6-8bbc-e8f426b0a200',
  clip: 'walk',
  frames: 4,
  fps: 8,
  frameWidth: 96,
  frameHeight: 96,
  sheet: '/images/generated/avatars/sheets/developer-walk-sheet.png',
  model: 'black-forest-labs/flux-3-image-klein',
  costRub: 1.2,
  source:
    'storage/images/generated/avatars/f685e3e2-6e34-42e6-8bbc-e8f426b0a200.png',
  createdAt: '2027-01-01T20:00:00.000Z',
}

/** Готовит корень проекта с манифестом спрайт-листов. */
const prepareRoot = async (sheets: unknown): Promise<string> => {
  const rootDirectory = await mkdtemp(join(tmpdir(), 'local-ai-tech-'))
  const directory = join(
    rootDirectory,
    'storage',
    'images',
    'generated',
    'avatars',
    'sheets',
  )

  await mkdir(directory, { recursive: true })
  await writeFile(
    join(directory, 'index.json'),
    JSON.stringify({ updatedAt: null, sheets }),
    'utf8',
  )

  return rootDirectory
}

/** Поднимает express с техническим разделом на случайном порту. */
const startServer = async (
  rootDirectory: string,
): Promise<{ url: string; close: () => Promise<void> }> => {
  const app = express()
  app.use('/tech', createTechRouter({ rootDirectory }))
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

describe('технический раздел ядра', () => {
  it('читает манифест спрайт-листов', async () => {
    const rootDirectory = await prepareRoot([sampleEntry])

    try {
      expect(await readAvatarSheets(rootDirectory)).toEqual([sampleEntry])
    } finally {
      await rm(rootDirectory, { recursive: true, force: true })
    }
  })

  it('без манифеста отдаёт пустой список', async () => {
    const rootDirectory = await mkdtemp(join(tmpdir(), 'local-ai-tech-empty-'))

    try {
      expect(await readAvatarSheets(rootDirectory)).toEqual([])
    } finally {
      await rm(rootDirectory, { recursive: true, force: true })
    }
  })

  it('рисует плеер и полосу кадров по записи манифеста', () => {
    const html = renderAvatarSheetsPage([sampleEntry])

    expect(html).toContain(
      'data-sheet="/images/generated/avatars/sheets/developer-walk-sheet.png"',
    )
    expect(html).toContain('data-frames="4"')
    expect(html).toContain('data-fps="8"')
    expect(html).toContain('1.2 ₽')
  })

  it('без записей подсказывает команду сборки листа', () => {
    const html = renderAvatarSheetsPage([])

    expect(html).toContain('Спрайт-листов пока нет')
    expect(html).toContain('sheet.mjs')
  })

  it('отдаёт страницу по адресу /tech/avatars', async () => {
    const rootDirectory = await prepareRoot([sampleEntry])
    const server = await startServer(rootDirectory)

    try {
      const response = await fetch(`${server.url}/tech/avatars`)

      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toContain('text/html')
      expect(await response.text()).toContain('спрайт-листы аватаров')
    } finally {
      await server.close()
      await rm(rootDirectory, { recursive: true, force: true })
    }
  })
})
