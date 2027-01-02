import { afterEach, beforeEach, vi } from 'vitest'

import { OFIS3D_AVATAR_SHEETS_BASE_URL } from '../defaults'
import {
  loadOfis3dAvatarSheetManifest,
  resetOfis3dAvatarSheetCache,
  resolveOfis3dAvatarSheet,
} from './avatarSheets'

/** Манифест, как его пишет `sheet.mjs`: два листа одного агента. */
const manifest = {
  updatedAt: '2027-01-02T02:27:12.019Z',
  sheets: [
    {
      id: 'agent-1-walk',
      name: 'developer',
      agentId: 'agent-1',
      clip: 'walk',
      frames: 4,
      fps: 8,
      frameWidth: 96,
      frameHeight: 96,
      sheet: '/images/generated/avatars/sheets/agent-1-walk-sheet.png',
      model: 'black-forest-labs/flux-3-image-klein',
      costRub: 1.2,
      source: null,
      createdAt: '2027-01-02T02:27:11.597Z',
    },
    {
      id: 'agent-1-idle',
      name: 'developer',
      agentId: 'agent-1',
      clip: 'idle',
      frames: 2,
      fps: 4,
      frameWidth: 96,
      frameHeight: 96,
      sheet: '/images/generated/avatars/sheets/agent-1-idle-sheet.png',
      model: 'black-forest-labs/flux-3-image-klein',
      costRub: 1.2,
      source: null,
      createdAt: '2027-01-02T02:27:12.019Z',
    },
  ],
}

describe('avatarSheets', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    resetOfis3dAvatarSheetCache()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('загружает манифест спрайт-листов с раздачи', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => manifest })

    const entries = await loadOfis3dAvatarSheetManifest()

    expect(entries).toHaveLength(2)
    expect(fetchMock).toHaveBeenCalledWith(
      `${OFIS3D_AVATAR_SHEETS_BASE_URL}/index.json`,
    )
  })

  it('отдаёт лист своего клипа с числом кадров и темпом', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => manifest })

    await expect(resolveOfis3dAvatarSheet('agent-1', 'walk')).resolves.toEqual({
      url: '/images/generated/avatars/sheets/agent-1-walk-sheet.png',
      frames: 4,
      fps: 8,
    })
  })

  it('нет листа клипа — берёт лист покоя', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => manifest })

    await expect(resolveOfis3dAvatarSheet('agent-1', 'sit')).resolves.toEqual({
      url: '/images/generated/avatars/sheets/agent-1-idle-sheet.png',
      frames: 2,
      fps: 4,
    })
  })

  it('листов агента нет — отдаёт null, чтобы сцена взяла GLB', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => manifest })

    await expect(
      resolveOfis3dAvatarSheet('agent-2', 'walk'),
    ).resolves.toBeNull()
  })

  it('манифеста нет (404) — пустой список и null, без падения', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 })

    await expect(loadOfis3dAvatarSheetManifest()).resolves.toEqual([])
    await expect(
      resolveOfis3dAvatarSheet('agent-1', 'idle'),
    ).resolves.toBeNull()
  })

  it('раздача недоступна — пустой список, без исключения', async () => {
    fetchMock.mockRejectedValue(new Error('сеть недоступна'))

    await expect(loadOfis3dAvatarSheetManifest()).resolves.toEqual([])
  })

  it('манифест запрашивается один раз — результат кешируется', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => manifest })

    await resolveOfis3dAvatarSheet('agent-1', 'walk')
    await resolveOfis3dAvatarSheet('agent-1', 'idle')

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
