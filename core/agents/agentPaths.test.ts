import { describe, expect, it } from 'vitest'

import {
  GLOBAL_CONFIG_FOLDER,
  resolveConfigurationPaths,
  validateConfigurationFolder,
} from './agentPaths'

describe('Пути и расположение конфигурации', () => {
  it('принимает глобальную папку .codex и локальное расположение', () => {
    for (const folder of [undefined, null, '', '.codex']) {
      expect(validateConfigurationFolder(folder)).toBeUndefined()
    }
  })

  it('отклоняет произвольные имена папок у конфигурации', () => {
    for (const folder of [
      '.',
      '..',
      '../x',
      'a/b',
      'a\\b',
      '.hidden',
      'work',
      'writer',
      '.codex/',
      ' .codex ',
    ]) {
      expect(validateConfigurationFolder(folder)).toBeDefined()
    }
  })

  it('вычисляет профиль глобальной конфигурации .codex в корне проекта', () => {
    expect(
      resolveConfigurationPaths('/project', {
        id: 'config-1',
        folder: GLOBAL_CONFIG_FOLDER,
      }),
    ).toEqual({
      home: '/project/.codex',
      workingDirectory: '/project',
    })
  })

  it('вычисляет изолированные каталоги локальной конфигурации в storage', () => {
    expect(
      resolveConfigurationPaths('/project', {
        id: 'config-2',
        folder: null,
      }),
    ).toEqual({
      home: '/project/storage/configs/config-2',
      workingDirectory: '/project/storage/configs/config-2/work',
    })
  })
})
