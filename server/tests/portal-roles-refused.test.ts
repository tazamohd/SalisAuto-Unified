/** Who the workshop's own routes turn away.
 *
 *  Portal roles hold some staff letters for their own portals — a supplier
 *  `procurement:v`, a customer `jobcards:v`, `estimates:v` and `invoices:v` —
 *  so the letter alone would open the parts, billing, fleet, insurance and
 *  job-core desks to them. Every refusal is 403 for an id that does not exist,
 *  which shows it comes before the lookup and says nothing about the record.
 *
 *  The advisor's `insurance:vce` opens a job card's claim and none of the
 *  insurance office's own records, whose routes also ask for `accounting`. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { COLLECTIONS } from '../src/registry'
import { startHarness, type Harness } from './harness'
import { client } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

type Method = 'get' | 'post' | 'put'
type Route = readonly [Method, string]

const PORTAL_ROLES = ['supplier', 'customer', 'fleet_manager', 'insurer_assessor'] as const satisfies readonly RoleId[]

const STAFF_ROUTES: readonly Route[] = [
  /* parts */
  ['post', '/api/v1/parts/requests'],
  ['get', '/api/v1/parts/requests'],
  ['get', '/api/v1/parts/requests/:id'],
  ['post', '/api/v1/parts/lines/:id/rfq'],
  ['post', '/api/v1/parts/rfqs/:id/quotes'],
  ['post', '/api/v1/parts/lines/:id/pick'],
  ['post', '/api/v1/parts/requests/:id/send'],
  ['post', '/api/v1/parts/requests/:id/purchase-orders'],
  ['post', '/api/v1/parts/supplier-bills/:id/lines'],
  ['get', '/api/v1/parts/purchase-orders/:id/match'],
  ['post', '/api/v1/parts/issue'],
  ['post', '/api/v1/parts/goods-receipt-lines/:id/return'],
  ['post', '/api/v1/parts/lines/:id/return'],
  /* billing */
  ['get', '/api/v1/billing/invoices/:id'],
  ['post', '/api/v1/billing/invoices/:id/submit'],
  ['post', '/api/v1/billing/invoices/:id/fix-and-resubmit'],
  ['post', '/api/v1/billing/invoices/:id/credit-notes'],
  ['post', '/api/v1/billing/jobs/:id/invoices'],
  ['post', '/api/v1/billing/payments'],
  ['get', '/api/v1/billing/payments/:id'],
  ['post', '/api/v1/billing/payments/:id/allocate'],
  ['get', '/api/v1/billing/partners/:id/exposure'],
  ['get', '/api/v1/billing/partners/:id/would-exceed'],
  ['get', '/api/v1/billing/partners/:id/kpis'],
  ['put', '/api/v1/billing/partners/:id/hold'],
  ['post', '/api/v1/billing/invoices/:id/short-pay'],
  ['get', '/api/v1/billing/invoices/:id/disputes'],
  ['post', '/api/v1/billing/invoices/:id/disputes'],
  ['post', '/api/v1/billing/disputes/:id/resolve'],
  /* fleet desk */
  ['get', '/api/v1/fleets/:id/account'],
  ['put', '/api/v1/fleets/:id/release-terms'],
  ['post', '/api/v1/fleet/check-ins'],
  ['get', '/api/v1/fleet/jobs/:id/release'],
  ['post', '/api/v1/fleet/jobs/:id/collector-check'],
  ['post', '/api/v1/fleet/jobs/:id/release-overrides'],
  ['post', '/api/v1/fleet/release-overrides/:id/decision'],
  ['get', '/api/v1/fleet/billing'],
  ['post', '/api/v1/fleet/statements/issue'],
  ['post', '/api/v1/fleet/payment-notices/:id/allocate'],
  ['post', '/api/v1/fleet/payment-notices/:id/reject'],
  /* insurance desk */
  ['get', '/api/v1/jobs/:id/insurance-claim'],
  ['put', '/api/v1/jobs/:id/insurance-claim'],
  ['post', '/api/v1/jobs/:id/insurance-claim/submit'],
  ['post', '/api/v1/jobs/:id/insurance-claim/deductible-payment'],
  ['get', '/api/v1/insurance/settlement'],
  ['post', '/api/v1/insurance/remittances'],
  /* job core */
  ['get', '/api/v1/jobs/:id/payer'],
  ['put', '/api/v1/jobs/:id/payer'],
  ['get', '/api/v1/jobs/:id/qc-rounds'],
  ['post', '/api/v1/jobs/:id/qc-rounds'],
  ['get', '/api/v1/jobs/:id/release-gate'],
  ['get', '/api/v1/estimates/:id/versions'],
  ['post', '/api/v1/estimates/:id/versions'],
  ['post', '/api/v1/estimates/:id/supplements'],
  ['post', '/api/v1/estimate-versions/:id/send'],
  ['post', '/api/v1/estimate-versions/:id/request-revision'],
]

/** Every read the generic routers give each insurance-gated collection. */
const COLLECTION_ROUTES: readonly Route[] = COLLECTIONS.filter((c) => c.module === 'insurance').flatMap((c) =>
  ['', '/export', '/:id', '/:id/history'].map((tail): Route => ['get', `/api/v1/${c.path}${tail}`]),
)

const INSURANCE_OFFICE_ROUTES: readonly Route[] = [
  ['post', '/api/v1/insurance-claims'],
  ['post', '/api/v1/insurance-claims/:id/approve'],
  ['post', '/api/v1/insurance-claims/:id/reject'],
  ['post', '/api/v1/insurance-claims/:id/pay'],
  ['post', '/api/v1/insurance-incidents'],
  ['post', '/api/v1/insurance-incidents/:id/parties'],
  ['post', '/api/v1/insurance-incidents/:id/claims'],
  ['post', '/api/v1/insurance-incidents/:id/events'],
  ['post', '/api/v1/insurance-claims/:id/events'],
  ['get', '/api/v1/insurance-claims/:id/case'],
  ['post', '/api/v1/insurance-claims/:id/authorize'],
  ['post', '/api/v1/insurance-claims/:id/supplements'],
  ['post', '/api/v1/insurance-supplements/:id/respond'],
  ['get', '/api/v1/insurance/claims/summary'],
  ['get', '/api/v1/loans/summary'],
  ['get', '/api/v1/vehicle-costs'],
  ['get', '/api/v1/vehicle-costs/export'],
]

const REPAIR_CASE_ROUTES: readonly Route[] = [
  ['post', '/api/v1/repair-cases'],
  ['post', '/api/v1/repair-cases/:id/confirm-references'],
  ['post', '/api/v1/repair-cases/:id/verify-holder'],
  ['post', '/api/v1/repair-cases/:id/consent-otp/request'],
  ['post', '/api/v1/repair-cases/:id/consent-otp/verify'],
  ['post', '/api/v1/repair-cases/:id/consent'],
  ['post', '/api/v1/repair-cases/:id/consent/withdraw'],
  ['post', '/api/v1/repair-cases/:id/verification-complete'],
  ['post', '/api/v1/repair-cases/:id/lines'],
  ['post', '/api/v1/repair-cases/:id/photos'],
  ['post', '/api/v1/repair-cases/:id/photos/:photoId/remove'],
  ['get', '/api/v1/repair-case-photos/:id/file'],
  ['post', '/api/v1/repair-cases/:id/submit'],
  ['post', '/api/v1/repair-cases/:id/void'],
  ['post', '/api/v1/repair-cases/:id/start-repair'],
  ['post', '/api/v1/repair-cases/:id/supplement'],
  ['post', '/api/v1/repair-cases/:id/finish'],
  ['post', '/api/v1/repair-cases/:id/signoff-otp/request'],
  ['post', '/api/v1/repair-cases/:id/signoff'],
  ['post', '/api/v1/repair-cases/:id/parts-invoice'],
  ['post', '/api/v1/repair-cases/:id/complete'],
  ['post', '/api/v1/repair-cases/:id/link-invoices'],
  ['post', '/api/v1/repair-cases/:id/payments'],
  ['post', '/api/v1/repair-cases/:id/close'],
  ['get', '/api/v1/repair-cases/:id/workspace'],
  ['get', '/api/v1/repair-cases'],
  ['get', '/api/v1/repair-cases/:id'],
  ['get', '/api/v1/repair-cases/:id/history'],
  ['get', '/api/v1/repair-case-lines/:id/history'],
  ['get', '/api/v1/repair-case-photos/:id/history'],
  ['get', '/api/v1/repair-case-decisions/:id/history'],
]

async function call(role: RoleId, [method, route]: Route): Promise<number> {
  const params = { id: ulid(), photoId: ulid() }
  const as = api(role)
  const reply = method === 'get' ? await as.get(route, params) : method === 'post' ? await as.post(route, params, {}) : await as.put(route, params, {})
  return reply.status
}

/** The routes that did not answer 403. */
async function admitted(role: RoleId, routes: readonly Route[]): Promise<string[]> {
  const out: string[] = []
  for (const route of routes) {
    const status = await call(role, route)
    if (status !== 403) out.push(`${route[0]} ${route[1]} -> ${status}`)
  }
  return out
}

describe('the workshop’s own routes', () => {
  it.each(PORTAL_ROLES)('refuse %s on every one, before any lookup', async (role) => {
    expect(await admitted(role, STAFF_ROUTES)).toEqual([])
  })

  it('still answer the staff who hold the letter', async () => {
    const reads = STAFF_ROUTES.filter(([method]) => method === 'get')
    expect(await admitted('owner', reads)).toHaveLength(reads.length)
    expect(await call('procurement', ['get', '/api/v1/parts/requests/:id'])).toBe(404)
    expect(await call('procurement', ['get', '/api/v1/parts/purchase-orders/:id/match'])).toBe(404)
  })
})

describe('the insurance office’s own records', () => {
  it('refuse the advisor on every collection read', async () => {
    expect(COLLECTION_ROUTES).toHaveLength(14 * 4)
    expect(await admitted('advisor', COLLECTION_ROUTES)).toEqual([])
  })

  it('refuse the advisor on every named route', async () => {
    expect(await admitted('advisor', INSURANCE_OFFICE_ROUTES)).toEqual([])
  })

  it('still answer the accountant', async () => {
    const reads = [...COLLECTION_ROUTES, ...INSURANCE_OFFICE_ROUTES].filter(([method]) => method === 'get')
    expect(await admitted('accountant', reads)).toHaveLength(reads.length)
    expect(await call('accountant', ['post', '/api/v1/insurance-claims'])).toBe(400)
    expect(await call('accountant', ['post', '/api/v1/insurance-incidents'])).toBe(400)
  })
})

describe('the insurer settlement', () => {
  const SETTLEMENT: readonly Route[] = [
    ['get', '/api/v1/insurance/settlement'],
    ['post', '/api/v1/insurance/remittances'],
  ]

  it.each(['advisor', 'frontdesk', 'callcenter'] as const)('refuses %s, whatever its invoice and payment grants', async (role) => {
    expect(await admitted(role, SETTLEMENT)).toEqual([])
  })

  it('answers the accountant', async () => {
    expect(await call('accountant', SETTLEMENT[0]!)).toBe(200)
    expect(await call('accountant', SETTLEMENT[1]!)).toBe(400)
  })
})

describe('the repair-case file', () => {
  it('refuses the advisor on every route, its history included', async () => {
    expect(await admitted('advisor', REPAIR_CASE_ROUTES)).toEqual([])
  })

  it('still answers the accountant', async () => {
    expect(await call('accountant', ['get', '/api/v1/repair-cases'])).toBe(200)
    expect(await call('accountant', ['get', '/api/v1/repair-cases/:id/workspace'])).toBe(404)
    expect(await call('accountant', ['get', '/api/v1/repair-cases/:id/history'])).toBe(404)
    expect(await call('accountant', ['post', '/api/v1/repair-cases/:id/consent-otp/request'])).toBe(404)
  })

  it('leaves the advisor the job card’s claim', async () => {
    expect(await call('advisor', ['get', '/api/v1/jobs/:id/insurance-claim'])).toBe(404)
    expect(await call('advisor', ['put', '/api/v1/jobs/:id/insurance-claim'])).toBe(400)
    expect(await call('advisor', ['post', '/api/v1/jobs/:id/insurance-claim/submit'])).toBe(404)
  })
})
