/** The root runner — a *scoping* config, not a third suite.
 *
 *  A bare `vitest run` at the repository root used to sweep the whole tree.
 *  Vitest's default include is every file whose name carries a `.test.` or
 *  `.spec.` suffix, and this repository holds several hundred copies of
 *  itself under gitignored scratch directories — `.fleet-worktrees/` (the
 *  Fleet orchestrator's worktrees) and `.claude/worktrees/` — plus the
 *  archived `legacy/` project, which is not part of this build and is not
 *  run by CI.
 *
 *  The result was a report of ~3,400 test files in which ~2,500 were
 *  duplicate checkouts: stale code with no resolvable dependencies of their
 *  own, so they failed at import and were counted as failed files. The
 *  headline number said "3,080 failed test files" and meant "you ran a test
 *  runner across your own scratch directories". Vitest does not exclude
 *  gitignored directories, only `node_modules` and a few build outputs.
 *
 *  This config scopes a root run to the two packages that actually own
 *  tests, and keeps their environments apart — `app/` is jsdom, `server/` is
 *  node against a real PostgreSQL. Each package's own `vitest.config.ts`
 *  stays the source of truth for how its suite runs; this file only says
 *  which of them a root run collects.
 *
 *  Running one suite is still better, because the server suite needs a
 *  reachable PostgreSQL and refuses to start without one:
 *
 *    app/    →  npm test
 *    server/ →  npm test
 *
 *  `defineConfig` is deliberately not imported: it is a type helper, and the
 *  repository root has no `vitest` in `node_modules` — there is no root
 *  workspace — so a config that imported `vitest/config` could not be
 *  bundled from here. A plain object is the same thing to the runner.
 */
export default {
  test: {
    projects: ['./app', './server'],
  },
}
