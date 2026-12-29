import wyw from '@wyw-in-js/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'

import { localAiPluginsPlugin } from './core/front/vitePlugin.ts'

const ignoreWywCssInTests = (): Plugin => ({
  name: 'local-ai:ignore-wyw-css-in-tests',
  apply: (_config, { mode }) => mode === 'test',
  enforce: 'pre',
  resolveId: (source) =>
    source.endsWith('.wyw-in-js.css') ? '\0local-ai-empty-wyw-css' : null,
  load: (id) => (id === '\0local-ai-empty-wyw-css' ? 'export {};' : null),
})

export default defineConfig({
  plugins: [
    localAiPluginsPlugin(),
    ignoreWywCssInTests(),
    react(),
    wyw({ prefixer: false }),
  ],
  server: {
    watch: {
      ignored: ['**/storage/**', '**/.codex/**', '**/.data/**'],
    },
  },
  resolve: {
    alias: {
      front: fileURLToPath(new URL('./front', import.meta.url)),
      '@local-ai/core-front': fileURLToPath(
        new URL('./core/front/PublicErrorBoundary/index.ts', import.meta.url),
      ),
      '@local-ai/plugin-contracts/front': fileURLToPath(
        new URL('./core/contracts/front.ts', import.meta.url),
      ),
      '@local-ai/ui-kit': fileURLToPath(
        new URL('./plugins/ui-kit/front/index.ts', import.meta.url),
      ),
    },
  },
  test: {
    environment: 'jsdom',
    exclude: [
      ...configDefaults.exclude,
      '.codex/**',
      'storage/**',
      '**/.data/**',
    ],
    globals: true,
    setupFiles: ['./front/test/setup.ts'],
  },
})
