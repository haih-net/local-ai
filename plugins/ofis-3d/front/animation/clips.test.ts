import {
  OFIS3D_AVATAR_CLIPS,
  OFIS3D_AVATAR_CLIP_FADE_SECONDS,
  resolveOfis3dAvatarClip,
  resolveOfis3dAvatarClipPlayback,
  resolveOfis3dAvatarWalkTimeScale,
} from './clips'

describe('resolveOfis3dAvatarClip', () => {
  it('держит общий набор клипов для спрайта и GLB-модели', () => {
    expect(OFIS3D_AVATAR_CLIPS).toEqual(['idle', 'walk', 'sit', 'gesture'])
  })

  it('в движении играет ходьбу, в покое — покой', () => {
    expect(resolveOfis3dAvatarClip({ moving: true })).toBe('walk')
    expect(resolveOfis3dAvatarClip({ moving: false })).toBe('idle')
  })
})

describe('resolveOfis3dAvatarClipPlayback', () => {
  it('крутит по кругу только ходьбу и посадку, покой и жест играет один раз', () => {
    expect(resolveOfis3dAvatarClipPlayback('walk')).toBe('loop')
    expect(resolveOfis3dAvatarClipPlayback('sit')).toBe('loop')
    expect(resolveOfis3dAvatarClipPlayback('idle')).toBe('once')
    expect(resolveOfis3dAvatarClipPlayback('gesture')).toBe('once')
  })

  it('держит кроссфейд в пределах контракта 0.15–0.2 с', () => {
    expect(OFIS3D_AVATAR_CLIP_FADE_SECONDS).toBeGreaterThanOrEqual(0.15)
    expect(OFIS3D_AVATAR_CLIP_FADE_SECONDS).toBeLessThanOrEqual(0.2)
  })
})

describe('resolveOfis3dAvatarWalkTimeScale', () => {
  it('ускоряет клип ходьбы под 1.5 тайла/с при росте 1.35 тайла', () => {
    expect(
      resolveOfis3dAvatarWalkTimeScale({ speed: 1.5, height: 1.35 }),
    ).toBeCloseTo(1.5 / 0.86)
  })

  it('пересчитывает скорость клипа от размера тайла в сцене', () => {
    expect(
      resolveOfis3dAvatarWalkTimeScale({ speed: 3, height: 2.7 }),
    ).toBeCloseTo(1.5 / 0.86)
  })

  it('не ломает клип при нулевой скорости или росте', () => {
    expect(resolveOfis3dAvatarWalkTimeScale({ speed: 0, height: 1.35 })).toBe(1)
    expect(resolveOfis3dAvatarWalkTimeScale({ speed: 1.5, height: 0 })).toBe(1)
  })
})
