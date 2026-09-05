import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  resolve: {
    alias: {
      /** `server/scripts/seed.ts` and three suites import the app's generated
       *  tables so the seed and the fixtures cannot drift. That module graph
       *  reaches `app/src/data/feature-rows.ts`, which uses the app's own `@/`
       *  alias, so the server has to understand it too — the same alias the
       *  server's tsconfig carries for the same reason. It resolves only
       *  component-free `.ts` data: `screens/feature/types.ts` takes its `Stat`
       *  from `components/shell/featureScreen.types.ts`, not from the `.tsx`. */
      '@': fileURLToPath(new URL('../app/src', import.meta.url)),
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
    /** Fails the run with one sentence when PostgreSQL is unreachable, instead
     *  of letting every suite's beforeAll throw and reporting the result as a
     *  couple of hundred skips. See the file for what that looked like. */
    globalSetup: ['tests/global-setup.ts'],
    /** The integration suites share one database; running them in parallel
     *  would have them resetting the schema underneath each other. */
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
})
