import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const webSrc = fileURLToPath(new URL('./apps/web/src', import.meta.url)).replace(/\\/g, '/')

export default defineConfig({
  resolve: {
    alias: [{ find: /^@\//, replacement: `${webSrc}/` }],
  },
  test: {
    environment: 'node',
    include: ['apps/**/src/**/*.test.ts', 'apps/web/build/**/*.test.ts'],
    server: { deps: { inline: true } },
  },
})
