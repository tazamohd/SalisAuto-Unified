import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  resolve: {
    alias: {
      '@salis/contract/rules': fileURLToPath(new URL('../packages/contract/src/rules/index.ts', import.meta.url)),
      '@salis/contract': fileURLToPath(new URL('../packages/contract/src/index.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/monitoring-alerting.test.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
  },
})
