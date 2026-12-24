// @vitest-environment node

import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { isCoreWatchIgnored } from './vitePlugin'

const projectRoot = resolve('/project')
const protectedFiles = new Set([
  resolve(projectRoot, 'vite.config.ts'),
  resolve(projectRoot, 'core/front/vitePlugin.ts'),
])

describe('isCoreWatchIgnored', () => {
  it.each([
    'vite.config.ts',
    'core/front/vitePlugin.ts',
    'core/server/createCoreServer.ts',
    'core/agents/AgentMessageRuntime.ts',
    'core/codex/CoreCodexManager.ts',
    '.env',
    '.env.local',
    'tsconfig.json',
    'tsconfig.app.tsbuildinfo',
    'package.json',
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
  ])('не позволяет Vite перезапустить сервер из-за %s', (filePath) => {
    expect(
      isCoreWatchIgnored(
        resolve(projectRoot, filePath),
        protectedFiles,
        projectRoot,
      ),
    ).toBe(true)
  })

  it.each([
    'core/front/FrontPluginHost/index.tsx',
    'plugins/agents/front/index.tsx',
    'plugins/agents/server/index.ts',
    'wiki/architecture/core-resilience.md',
  ])('оставляет горячую перезагрузку интерфейса для %s', (filePath) => {
    expect(
      isCoreWatchIgnored(
        resolve(projectRoot, filePath),
        protectedFiles,
        projectRoot,
      ),
    ).toBe(false)
  })

  it('не затрагивает файлы вне корня проекта, не входящие в зависимости конфига', () => {
    expect(
      isCoreWatchIgnored(
        resolve('/other/vite.config.ts'),
        protectedFiles,
        projectRoot,
      ),
    ).toBe(false)
  })
})
