/** S5-1: the negative half of the NS3–NS6 smoke coverage.
 *
 *  `collections.test.ts` ("NS3–NS6 collection endpoints respond 200 with rows
 *  array") pins the positive path: owner 200, no token 401. This file adds
 *  what certification actually needs, path-matched per endpoint:
 *
 *    - 403 for a role the matrix denies the collection's module — looked up
 *      live from COLLECTIONS + granted(), so a registry remap or matrix
 *      change moves the expectation instead of stranding it;
 *    - 404 (never 403) for an authorized role asking for an id that is not
 *      theirs to see — absent and cross-tenant are indistinguishable by
 *      design, which is the whole point of the 404 rule.
 *
 *  The path list is copied verbatim from the NS3–NS6 block in
 *  `collections.test.ts`; if a path is removed there, remove it here too.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { COLLECTIONS } from '../src/registry'
import { granted } from '../src/security/actions'
import { ROLE_IDS, type RoleId } from '@salis/contract'
import { startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/* A syntactically valid ULID no seed will ever mint. */
const ABSENT_ID = '01ARZ3NDEKTSV4RRFFQ69G5FAV'

const NS_PATHS = [
  // NS3
  'inventory/reorder-rules', 'procurement/shipments', 'procurement/network-quotes',
  'procurement/tasks', 'portal/suppliers',
  // NS4
  'finance/budgets', 'finance/capital-assets', 'finance/cash-flow', 'finance/loss-entries',
  'bi/profit-analysis', 'bi/heatmaps', 'bi/insights', 'bi/dashboard-widgets',
  'bi/kpi-snapshots', 'portal/activity', 'procurement/reports',
  // NS5
  'customer/profiles', 'customer/reminders', 'customer/reviews', 'customer/ltv',
  'quality/iso', 'quality/control', 'technician/performance', 'technician/docs',
  'technician/parts', 'technician/software', 'compliance/management', 'compliance/environmental',
  // NS6
  'accounting/contracts', 'parts/dynamic-pricing', 'emerging/technologies',
  'compliance/equipment-calibration', 'ai/price-optimizer', 'emerging/next-gen',
  'accounting/partners-account', 'parts/marketplace', 'portals/communications',
  'compliance/safety-incidents', 'admin/workflow-builder', 'parts/availability',
] as const

interface Surface {
  path: string
  module: string
  deniedRole: RoleId
  grantedRole: RoleId
}

const surfaces: Surface[] = NS_PATHS.map((path) => {
  const def = COLLECTIONS.find((d) => d.path === path)
  if (!def) throw new Error(`no collection registered at "${path}" — the smoke list and the registry disagree`)
  const deniedRole = ROLE_IDS.find((r) => r !== 'test' && !granted(def.module, 'v', r))
  const grantedRole = ROLE_IDS.find((r) => granted(def.module, 'v', r))
  if (!deniedRole) throw new Error(`every role holds ${def.module}:v — no denied role to probe ${path} with`)
  if (!grantedRole) throw new Error(`no role holds ${def.module}:v for ${path}`)
  return { path, module: def.module, deniedRole, grantedRole }
})

describe('NS3–NS6 collections refuse a role without the module grant (403, code forbidden)', () => {
  for (const s of surfaces) {
    it(`${s.path} → 403 for ${s.deniedRole} (no ${s.module}:v)`, async () => {
      const bearer = await harness.token(s.deniedRole)
      const response = await harness.app.inject({
        method: 'GET',
        url: `/api/v1/${s.path}`,
        headers: { authorization: `Bearer ${bearer}` },
      })
      expect(response.statusCode, response.body).toBe(403)
      expect(JSON.parse(response.payload).error.code).toBe('forbidden')
    })
  }
})

describe('NS3–NS6 collections answer 404, never 403, for a record that is not yours to see', () => {
  for (const s of surfaces) {
    it(`${s.path}/:id → 404 for ${s.grantedRole} on an absent/foreign id`, async () => {
      const bearer = await harness.token(s.grantedRole)
      const response = await harness.app.inject({
        method: 'GET',
        url: `/api/v1/${s.path}/${ABSENT_ID}`,
        headers: { authorization: `Bearer ${bearer}` },
      })
      expect(response.statusCode, response.body).toBe(404)
    })
  }
})
