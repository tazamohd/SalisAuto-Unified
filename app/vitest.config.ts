import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

/** Unit and component runner.
 *
 *  The `@/` alias mirrors `vite.config.ts` exactly — a test that resolved
 *  imports differently from the build would be testing a different program.
 *
 *  Coverage gates (MASTER_TEST_STRATEGY "Coverage gates"): ≥ 90% on the RBAC
 *  engine and the money helpers, which are the two modules where a silent
 *  regression is a permission hole or a wrong invoice. The global floor is set
 *  to what the suite currently reaches rather than the strategy's eventual 70%:
 *  most of `src/` is screens that only the route smoke and later waves cover,
 *  and a threshold that fails on every run gets deleted within a day. It
 *  ratchets — raise it as component and integration coverage lands, never lower
 *  it to accommodate a regression.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Mirrors vite.config.ts, which has the reason: tests must resolve the
      // deep auth entry exactly as the build does, or they test a different
      // program from the one the bundle gate measures.
      '@contract/auth': fileURLToPath(new URL('../packages/contract/src/entities/auth', import.meta.url)),
      // The overdue rules alone, for the same reason: the deep entry
      // resolves in the build, so it must resolve here too or a test would
      // exercise a different program from the one the bundle gate measures.
      '@contract/rules/overdue': fileURLToPath(
        new URL('../packages/contract/src/rules/overdue', import.meta.url),
      ),
      // The calendar rules alone, mirroring vite.config.ts.
      '@contract/rules/calendar': fileURLToPath(
        new URL('../packages/contract/src/rules/calendar', import.meta.url),
      ),
      // The payment-term entity alone, mirroring vite.config.ts.
      '@contract/payment-term': fileURLToPath(
        new URL('../packages/contract/src/entities/payment-term', import.meta.url),
      ),
      // The procurement entity alone, for the same reason: the deep entry
      // resolves in the build, so it must resolve here too or a test would
      // exercise a different program from the one the bundle gate measures.
      '@contract/procurement': fileURLToPath(
        new URL('../packages/contract/src/entities/procurement', import.meta.url),
      ),
      '@contract/rules/procurement': fileURLToPath(
        new URL('../packages/contract/src/rules/procurement', import.meta.url),
      ),
      // The Saudi plate rule alone, mirroring vite.config.ts.
      '@contract/rules/reviews': fileURLToPath(new URL('../packages/contract/src/rules/reviews', import.meta.url)),
      '@contract/rules/campaigns': fileURLToPath(new URL('../packages/contract/src/rules/campaigns', import.meta.url)),
      '@contract/rules/plates': fileURLToPath(
        new URL('../packages/contract/src/rules/plates', import.meta.url),
      ),
      // The inventory rules alone, mirroring vite.config.ts.
      '@contract/rules/inventory': fileURLToPath(
        new URL('../packages/contract/src/rules/inventory', import.meta.url),
      ),
      // The permission-matrix entity alone, mirroring vite.config.ts.
      '@contract/rbac-matrix': fileURLToPath(
        new URL('../packages/contract/src/entities/rbac-matrix', import.meta.url),
      ),
      // The primitives alone, mirroring vite.config.ts.
      '@contract/primitives': fileURLToPath(
        new URL('../packages/contract/src/primitives', import.meta.url),
      ),
      '@contract': fileURLToPath(new URL('../packages/contract/src/index', import.meta.url)),
      zod: fileURLToPath(new URL('./node_modules/zod', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    pool: 'forks',
    /* A machine with many cores forks one jsdom worker per test file — 700
     * test files on 27 Dec 2026. At 22-way concurrency those forks exhausted
     * the machine's free memory: workers died with "Zone Allocation failed -
     * process out of memory" and the rest hit the 20 s test timeout. Capping
     * the pool bounds memory; a CI runner already had fewer cores than this. */
    maxWorkers: 8,
    globals: false,
    setupFiles: ['./src/test-setup.ts'],
    // `src/**` is included too: five co-located suites (ar-coverage, the two
    // repository suites, the http client, the icon registry) sat under src/
    // and never ran while only `tests/**` was matched — a suite that is never
    // executed asserts nothing. New tests still belong in tests/.
    include: ['tests/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    // Hundreds of files of jsdom component rendering across forked workers oversubscribe
    // a developer machine, and the 5 s default was expiring on tests that pass
    // in 300 ms when run alone — a different handful on every run. A timeout
    // that fires on scheduling latency reports a problem the code does not
    // have, and a suite that cries wolf stops being read. Nothing here waits
    // longer than it needs to: a passing test still finishes as fast as it
    // ever did. See `asyncUtilTimeout` in `src/test-setup.ts` for the matching
    // ceiling on Testing Library's `findBy*` polling.
    testTimeout: 20_000,
    hookTimeout: 20_000,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        // Generated data tables: rows ported from the design bundle, not logic.
        'src/data/generated/**',
        'src/test-setup.ts',
        'src/main.tsx',
        'src/vite-env.d.ts',
        // A user-supplied `exclude` replaces vitest's defaults, so the
        // co-located test files must be named or they count as covered source.
        'src/**/*.test.{ts,tsx}',
      ],
      thresholds: {
        // Measured 28.4% lines / 81.8% branches / 65.2% functions with this
        // suite. The floors sit a little under that so a sibling agent landing
        // a large screen mid-wave does not turn the gate red for work that has
        // nothing to do with it. Raise them as integration and API coverage
        // lands; never lower them to accommodate a regression.
        lines: 25,
        statements: 25,
        functions: 60,
        branches: 75,
        // The rule engine and the money helpers — where a silent regression is
        // a permission hole or a wrong invoice. Both are at 100% today.
        'src/data/rbac.ts': { lines: 90, statements: 90, functions: 90, branches: 90 },
        'src/components/ui/Money.tsx': { lines: 90, statements: 90, functions: 90, branches: 90 },
        'src/components/ui/Charts.tsx': { lines: 90, statements: 90, functions: 90, branches: 90 },
      },
    },
  },
})
