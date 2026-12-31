import { describe, expect, it } from 'vitest'

import { getResizedImagePath } from './getResizedImagePath'

describe('getResizedImagePath', () => {
  it('строит адрес уменьшенной копии для пути из разметки', () => {
    expect(getResizedImagePath('/images/generated/2026/12/31/cat.png')).toBe(
      '/images/resized/middle/2026/12/31/cat.png',
    )
  })

  it('подставляет запрошенный размер копии', () => {
    expect(
      getResizedImagePath('/images/generated/2026/12/31/cat.png', 'big'),
    ).toBe('/images/resized/big/2026/12/31/cat.png')
  })

  it('понимает абсолютный путь к файлу в storage', () => {
    expect(
      getResizedImagePath(
        '/shared/www/haih/local-ai/storage/images/generated/2026/12/31/cat.png',
        'small',
      ),
    ).toBe('/images/resized/small/2026/12/31/cat.png')
  })

  it('кодирует сегменты пути и оставляет внешние ссылки без изменений', () => {
    expect(
      getResizedImagePath('/images/generated/2026/12/31/кот в шапке.png'),
    ).toBe(
      '/images/resized/middle/2026/12/31/%D0%BA%D0%BE%D1%82%20%D0%B2%20%D1%88%D0%B0%D0%BF%D0%BA%D0%B5.png',
    )
    expect(getResizedImagePath('https://example.com/cat.png')).toBe(
      'https://example.com/cat.png',
    )
    expect(getResizedImagePath('/settings/avatar.png')).toBe(
      '/settings/avatar.png',
    )
  })
})
