import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

/** MVP-08: the same suite as vitest.config.ts, with one change — every file
 *  runs in a single forked process instead of one worker per file. This
 *  machine's memory pressure kills the spawned workers part-way through a
 *  full run (exit -1, no summary), which is a host limitation, not a test
 *  result. Nothing else differs: same include, same globalSetup, same
 *  fileParallelism: false. */
export default defineConfig({
  resolve: {
    alias: {
      '@salis/contract/rules': fileURLToPath(
        new URL('../packages/contract/src/rules/index.ts', import.meta.url),
      ),
      '@salis/contract': fileURLToPath(
        new URL('../packages/contract/src/index.ts', import.meta.url),
      ),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    setupFiles: process.env.ENDPOINT_COVERAGE === '1' ? ['tests/endpoint-coverage.setup.ts'] : [],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
  },
})
