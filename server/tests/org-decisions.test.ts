/** `GET /org-decisions` · `PUT /org-decisions/:key` (BLK-013 wave 2).
 *
 *  The catalog in `@salis/contract` declares each key's type, governing module
 *  and open decision; these prove the route never invents a value for an unset
 *  key, validates against the key's own schema, gates on the key's module, and
 *  keeps one organization's configuration out of another's reach. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ulid } from 'ulid'
import { startHarness, SEED, type Harness } from './harness'

let h: Harness
const KEY = 'finance.fiscalYearStartMonth'

function get(bearer: string) {
  return h.app.inject({
    method: 'GET',
    url: '/api/v1/org-decisions',
    headers: { authorization: `Bearer ${bearer}` },
  })
}

function put(key: string, value: unknown, bearer: string) {
  return h.app.inject({
    method: 'PUT',
    url: `/api/v1/org-decisions/${key}`,
    payload: { value } as object,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

type Rows = { rows: Array<{ key: string; configured: boolean; value: unknown; decision: string }> }

beforeAll(async () => {
  h = await startHarness()
})

afterAll(async () => {
  await h?.close()
})

describe('org settings', () => {
  it('reports an unset key as unconfigured with no value — never a default', async () => {
    const res = await get(await h.token('accountant'))
    expect(res.statusCode).toBe(200)
    const row = (res.json() as Rows).rows.find((r) => r.key === KEY)
    expect(row).toMatchObject({ configured: false, value: null, decision: 'D-001' })
  })

  it('sets a key the caller may edit, and reads it back', async () => {
    const bearer = await h.token('accountant')
    const res = await put(KEY, 4, bearer)
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ key: KEY, configured: true, value: 4 })
    const row = ((await get(bearer)).json() as Rows).rows.find((r) => r.key === KEY)
    expect(row).toMatchObject({ configured: true, value: 4 })
  })

  it("refuses a value outside the key's own schema", async () => {
    const res = await put(KEY, 13, await h.token('accountant'))
    expect(res.statusCode).toBe(400)
  })

  it('answers 404 for a key that is not in the catalog', async () => {
    const res = await put('finance.madeUp', 1, await h.token('accountant'))
    expect(res.statusCode).toBe(404)
  })

  it("refuses an edit without the key's module grant (owner holds accounting vax, no e)", async () => {
    const res = await put(KEY, 1, await h.token('owner'))
    expect(res.statusCode).toBe(403)
  })

  it('hides keys whose module the caller cannot view, and refuses a role that can view none', async () => {
    const tech = await get(await h.token('technician'))
    expect(tech.statusCode).toBe(403)
    const customer = await get(await h.token('customer'))
    expect(customer.statusCode).toBe(403)
  })

  it("never shows one organization's configuration to another", async () => {
    await put(KEY, 7, await h.token('accountant'))
    const other = await h.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const row = ((await get(other)).json() as Rows).rows.find((r) => r.key === KEY)
    expect(row).toMatchObject({ configured: false, value: null })
  })
})

/** D-002 was gated on `accounting`, which only the accountant may edit. It is
 *  an organization-wide setting like the others, so it is governed by
 *  `settings`: the owner and the manager hold `settings:e` and can set it,
 *  and the accountant — who holds no `settings` grant at all — can neither see
 *  nor change it. */
describe('the default payment terms setting (D-002)', () => {
  const TERMS_KEY = 'finance.defaultPaymentTermsDays'
  let termId = ''

  beforeAll(async () => {
    /* A payment term this organization keeps: D-002 stores the id of one of
     * its existing terms (the contract's `paymentTerm` entity), not a free
     * number of days. */
    const res = await h.app.inject({
      method: 'POST',
      url: '/api/v1/accounting/payment-terms',
      headers: {
        authorization: `Bearer ${await h.token('accountant')}`,
        'content-type': 'application/json',
      },
      payload: {
        name: 'Default term 30 days',
        lines: [{ valueType: 'balance', days: 30, endOfMonth: false }],
      } as object,
    })
    expect(res.statusCode, res.body).toBe(201)
    termId = (res.json() as { _id: string })._id
  })

  it('lets the owner set it to one of the organization’s payment terms', async () => {
    const res = await put(TERMS_KEY, termId, await h.token('owner'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({
      key: TERMS_KEY,
      module: 'settings',
      configured: true,
      value: termId,
      input: { kind: 'paymentTerm' },
    })
  })

  it('lets the manager set it', async () => {
    const res = await put(TERMS_KEY, termId, await h.token('manager'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ key: TERMS_KEY, module: 'settings', configured: true, value: termId })
  })

  it('lets the accountant set it too, who holds the accounting grant', async () => {
    const res = await put(TERMS_KEY, termId, await h.token('accountant'))
    expect(res.statusCode, res.body).toBe(200)
  })

  it('refuses a role that holds neither module', async () => {
    const res = await put(TERMS_KEY, termId, await h.token('technician'))
    expect(res.statusCode, res.body).toBe(403)
  })

  it('names the modules that open it', async () => {
    const res = await get(await h.token('owner'))
    const row = (res.json() as { rows: Array<{ key: string; modules: string[] }> }).rows.find(
      (r) => r.key === TERMS_KEY,
    )
    expect(row, res.body).toBeTruthy()
    expect(row!.modules).toEqual(['settings', 'accounting'])
  })

  it('refuses an id that is not an active payment term the organization keeps', async () => {
    const unknown = await put(TERMS_KEY, ulid(), await h.token('owner'))
    expect(unknown.statusCode, unknown.body).toBe(400)
    expect((unknown.json() as { error: { message: string } }).error.message).toBe(
      'Choose one of the payment terms this organization keeps.',
    )
  })

  it('refuses a free number of days: only a payment term id is stored', async () => {
    const res = await put(TERMS_KEY, 30, await h.token('owner'))
    expect(res.statusCode, res.body).toBe(400)
  })

  it('lists the setting for the owner, the manager and the accountant', async () => {
    const keysFor = async (role: 'owner' | 'manager' | 'accountant') => {
      const res = await get(await h.token(role))
      expect(res.statusCode, res.body).toBe(200)
      return (res.json() as Rows).rows.map((r) => r.key)
    }
    expect(await keysFor('owner')).toContain(TERMS_KEY)
    expect(await keysFor('manager')).toContain(TERMS_KEY)
    expect(await keysFor('accountant')).toContain(TERMS_KEY)
  })
})
