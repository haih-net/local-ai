import { afterEach, beforeEach, vi } from 'vitest'

import { DEFAULT_OFIS3D_AVATAR_URL, OFIS3D_AVATARS_BASE_URL } from '../defaults'
import {
  createOfis3dAvatarUrl,
  resetOfis3dAvatarUrlCache,
  resolveOfis3dAvatarUrl,
  resolveOfis3dAvatarUrls,
} from './avatarUrls'

describe('avatarUrls', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    resetOfis3dAvatarUrlCache()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('собирает адрес аватара по маске id агента', () => {
    expect(createOfis3dAvatarUrl('agent-1', OFIS3D_AVATARS_BASE_URL)).toBe(
      '/images/generated/avatars/agent-1.glb',
    )
  })

  it('отдаёт свой GLB, если файл агента есть на раздаче', async () => {
    fetchMock.mockResolvedValue({ ok: true })

    await expect(resolveOfis3dAvatarUrl('agent-1')).resolves.toBe(
      '/images/generated/avatars/agent-1.glb',
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/images/generated/avatars/agent-1.glb',
      { method: 'HEAD' },
    )
  })

  it('отдаёт фолбэк, если файла агента ещё нет (404)', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 })

    await expect(resolveOfis3dAvatarUrl('agent-1')).resolves.toBe(
      DEFAULT_OFIS3D_AVATAR_URL,
    )
  })

  it('отдаёт фолбэк и не падает, если раздача недоступна', async () => {
    fetchMock.mockRejectedValue(new Error('сеть недоступна'))

    await expect(resolveOfis3dAvatarUrl('agent-1')).resolves.toBe(
      DEFAULT_OFIS3D_AVATAR_URL,
    )
  })

  it('не проверяет один адрес дважды — результат кешируется', async () => {
    fetchMock.mockResolvedValue({ ok: false })

    await resolveOfis3dAvatarUrl('agent-1')
    await resolveOfis3dAvatarUrl('agent-1')

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('проставляет адреса всем агентам, сохраняя порядок списка', async () => {
    fetchMock.mockImplementation(async (url: string) => ({
      ok: url.endsWith('/agent-2.glb'),
    }))

    await expect(
      resolveOfis3dAvatarUrls([
        { id: 'agent-1', name: 'Первый' },
        { id: 'agent-2', name: 'Второй' },
      ]),
    ).resolves.toEqual([
      {
        id: 'agent-1',
        name: 'Первый',
        avatarUrl: DEFAULT_OFIS3D_AVATAR_URL,
      },
      {
        id: 'agent-2',
        name: 'Второй',
        avatarUrl: '/images/generated/avatars/agent-2.glb',
      },
    ])
  })
})
