import { defineConfig } from 'vitest/config'

/** Contract's own runner. Without it, vitest walks up and finds the
 *  repository-root config, whose `projects: ['./app', './server']` list is
 *  resolved relative to the invoking directory and explodes here. Pure
 *  schema tests: node environment, no database, no globals — tests import
 *  { describe, it, expect } from 'vitest' explicitly. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
})
