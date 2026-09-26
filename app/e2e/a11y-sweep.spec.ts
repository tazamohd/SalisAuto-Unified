/** Parametric axe sweep — every rendered, implemented, non-parameterised route
 *  in the capability registry, one test per route.
 *
 *  `e2e/a11y.spec.ts` and `e2e/axe.spec.ts` hand-pick a handful of hero/shell
 *  screens. This sweep instead walks `REGISTRY` (the generated capability
 *  inventory) and takes every route the registry says is `IMPLEMENTED` and
 *  has no `:param` segment (a route that needs an id can't be visited
 *  parametrically without a seeded record). Each route is seeded with a role
 *  appropriate to its `surface` (mirroring the role choices in the existing
 *  axe specs: `null` for unauthenticated surfaces, a surface-specific role
 *  otherwise) and swept for wcag2a/wcag2aa violations at critical/serious
 *  impact.
 *
 *  Ratchet, not a hard zero: `e2e/a11y-baseline.json` lists, per route, the
 *  violation ids already known and tolerated there. A route fails only when
 *  it produces a critical/serious violation id that ISN'T in its baseline
 *  entry — a new defect, not the backlog. Run with `A11Y_UPDATE=1` to write
 *  the currently-observed ids as the new baseline instead of asserting. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { seedRole, gotoReady } from './helpers'
import { REGISTRY } from '../src/data/generated/master-registry'

const BASELINE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'a11y-baseline.json')
const baseline: Record<string, string[]> = existsSync(BASELINE)
  ? JSON.parse(readFileSync(BASELINE, 'utf8'))
  : {}
const observed: Record<string, string[]> = {}
const updating = Boolean(process.env.A11Y_UPDATE)

/** Role to seed for a given route/surface, mirroring the choices
 *  `e2e/a11y.spec.ts` makes by hand: unauthenticated surfaces get no role,
 *  authenticated ones get the role that actually owns that surface rather
 *  than a blanket owner. `portal` mixes four different portals under one
 *  surface value, so it is disambiguated by route prefix. */
function roleFor(route: string, surface: string): string | null {
  switch (surface) {
    case 'auth':
    case 'public':
    case 'reference':
      return null
    case 'customer-app':
    case 'native':
      return 'customer'
    case 'kiosk':
      return 'frontdesk'
    case 'call-center':
      return 'callcenter'
    case 'portal':
      if (route.startsWith('/customer-portal')) return 'customer'
      if (route.startsWith('/procurement-portal')) return 'procurement'
      if (route.startsWith('/supplier-portal')) return 'supplier'
      if (route.startsWith('/technician-portal')) return 'technician'
      return 'owner'
    case 'app':
    default:
      return 'owner'
  }
}

/** Unique, parametrically-visitable, implemented routes: dedupe (a route can
 *  appear more than once in the registry, e.g. redirect aliases), drop
 *  anything with a `:param` segment, and keep only `IMPLEMENTED`. */
const ROUTES: ReadonlyArray<{ route: string; role: string | null }> = (() => {
  const seen = new Set<string>()
  const out: Array<{ route: string; role: string | null }> = []
  for (const entry of REGISTRY) {
    if (entry.status !== 'IMPLEMENTED') continue
    if (entry.route.includes(':')) continue
    if (seen.has(entry.route)) continue
    seen.add(entry.route)
    out.push({ route: entry.route, role: roleFor(entry.route, entry.surface) })
  }
  return out
})()

type Violation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number]

test.describe('Accessibility — parametric axe sweep', () => {
  /* `afterAll` runs once per worker, and each worker only saw its own slice
   * of routes, so a parallel update would let the last worker overwrite the
   * baseline with a fraction of it. Updating keeps the sweep in one worker. */
  test.describe.configure({ mode: updating ? 'serial' : 'parallel' })
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 860, 'desktop project only')

  for (const { route, role } of ROUTES) {
    test(route, async ({ browser }) => {
      const ctx = await browser.newContext()
      if (role) await seedRole(ctx, role)
      const page = await ctx.newPage()
      await gotoReady(page, route)

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze()

      const blocking: Violation[] = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      )
      const ids = blocking.map((v) => v.id).sort()
      observed[route] = ids

      if (!updating) {
        const allowed = new Set(baseline[route] ?? [])
        const newIds = ids.filter((id) => !allowed.has(id))
        const detail = blocking
          .filter((v) => newIds.includes(v.id))
          .map(
            (v) =>
              `[${v.impact}] ${v.id} — ${v.help} (${v.nodes.length} node${v.nodes.length === 1 ? '' : 's'})\n` +
              v.nodes
                .slice(0, 5)
                .map((n) => `    ${n.target.join(' ')}`)
                .join('\n'),
          )
          .join('\n')
        expect(newIds, `new critical/serious axe violations on ${route}:\n${detail}`).toEqual([])
      }

      await ctx.close()
    })
  }

  test.afterAll(() => {
    // A project whose viewport skipped every test observed nothing; writing
    // that would erase the baseline the desktop project just produced.
    if (!updating || Object.keys(observed).length === 0) return
    const next: Record<string, string[]> = {}
    for (const route of Object.keys(observed).sort()) {
      if (observed[route].length) next[route] = observed[route]
    }
    writeFileSync(BASELINE, JSON.stringify(next, null, 2) + '\n')
  })
})
