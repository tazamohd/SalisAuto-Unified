/** Endpoint path coverage — opt-in instrumentation (ENDPOINT_COVERAGE=1).
 *
 *  Loaded as a vitest setup file only when the variable is set (see
 *  `vitest.config.ts`), so the normal suite and CI never see it. It wraps the
 *  Fastify factory rather than touching `src/app.ts`: every app a suite builds
 *  — through `harness.ts`, `helpers.ts` or directly — gets two root hooks
 *  before any plugin registers, and root hooks are inherited by the `/api/v1`
 *  encapsulation context.
 *
 *    - `onRoute` records every registered method + URL pattern;
 *    - `onResponse` records the pattern a request actually matched
 *      (`request.routeOptions.url`) with the status it answered, so the report
 *      can tell a route exercised for real from one only ever refused at 401.
 *
 *  Each test file writes its own JSON into ENDPOINT_COVERAGE_DIR (default
 *  `server/.endpoint-coverage/`, gitignored); `scripts/endpoint-coverage.ts`
 *  aggregates them. HEAD is ignored: Fastify adds a HEAD twin for every GET. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { afterAll, vi } from 'vitest'

const registered = new Set<string>()
const hits = new Map<string, Set<number>>()

function keyOf(method: string, url: string): string {
  return `${method.toUpperCase()} ${url}`
}

vi.mock('fastify', async (importOriginal) => {
  const mod = (await importOriginal()) as Record<string, unknown> & { default?: unknown }
  const original = (mod.default ?? mod) as (...args: unknown[]) => any
  const wrapped = (...args: unknown[]) => {
    const app = original(...args)
    app.addHook('onRoute', (route: { method: string | string[]; url: string }) => {
      const methods = Array.isArray(route.method) ? route.method : [route.method]
      for (const method of methods) {
        if (method.toUpperCase() === 'HEAD') continue
        registered.add(keyOf(method, route.url))
      }
    })
    app.addHook(
      'onResponse',
      async (request: { method: string; routeOptions?: { url?: string } }, reply: { statusCode: number }) => {
        const url = request.routeOptions?.url
        if (!url || request.method.toUpperCase() === 'HEAD') return
        const key = keyOf(request.method, url)
        const statuses = hits.get(key) ?? new Set<number>()
        statuses.add(reply.statusCode)
        hits.set(key, statuses)
      },
    )
    return app
  }
  Object.assign(wrapped, original)
  return { ...mod, default: wrapped }
})

afterAll(() => {
  const dir =
    process.env.ENDPOINT_COVERAGE_DIR ??
    fileURLToPath(new URL('../.endpoint-coverage/', import.meta.url))
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, `hits-${process.pid}-${randomUUID()}.json`),
    JSON.stringify({
      registered: [...registered],
      hits: Object.fromEntries([...hits].map(([key, statuses]) => [key, [...statuses]])),
    }),
  )
})
