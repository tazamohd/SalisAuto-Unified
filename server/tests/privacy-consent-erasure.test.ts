/** OC-03 — the privacy foundation: consent and data-subject requests.
 *
 *  What is proved:
 *    - a consent record is one standing per (subject, purpose): granting stamps
 *      `grantedAt`, withdrawing stamps `withdrawnAt` and clears the grant, a
 *      second record for the same pair is a 409, and a consent against a
 *      stranger's id is a 404;
 *    - a data-subject request moves only along its transition table, server-
 *      side: it cannot jump to `completed`, a rejection needs a reason, and the
 *      transition timestamps are the server's;
 *    - a completed `erasure` anonymises the subject's own data — the `customers`
 *      row's name/phone/email/notes and the owner name on their vehicles — and
 *      is **idempotent**: running it again lands the same bytes and changes
 *      nothing;
 *    - exempt records are **never touched**: a tax invoice keeps the subject's
 *      name after the erasure, because the law requires the controller to keep
 *      it, and the request lists what it preserved and why;
 *    - an erasure cannot complete without a matched customer.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, isNull } from 'drizzle-orm'
import type { RoleId } from '@salis/contract'
import { ERASURE_EXEMPT_CLASSES, isErasable } from '@salis/contract'
import { customers, invoices, vehicles } from '../src/db/schema'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { anonymiseSubject } from '../src/privacy-writers'
import { startHarness, SEED, type Harness, type TokenOverrides } from './harness'

let h: Harness
/** A valid 26-character ULID that was never seeded. */
const ABSENT_CUSTOMER = '01JQ0000000000000000000000'

type Json = Record<string, unknown>

async function tok(role: RoleId, overrides: Partial<TokenOverrides> = {}) {
  return h.token(role, overrides)
}

function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function create(path: string, bearer: string, body: Json): Promise<Json> {
  const res = await call('POST', path, bearer, body)
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Json
}

/** Reads one tenant's rows outside the request path, to check what an erasure
 *  did (or did not) touch. System principal: org-wide scope, same org as the
 *  seed. */
function read<T>(cb: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(h.handle.db, systemPrincipal(SEED.orgId, SEED.systemUserId), cb)
}

/** A fresh customer and one vehicle that names them, for a self-contained
 *  erasure that depends on no seeded row. Returns their ids and the vehicle's
 *  plate. */
async function makeSubject(owner: string, suffix: string) {
  const customer = await create('/customers', owner, {
    name: `Subject ${suffix}`,
    phone: `+96650${suffix}`,
    email: `subject.${suffix}@example.sa`,
    notes: 'has a standing appointment',
  })
  const vehicle = await create('/vehicles', owner, {
    plate: `SUB ${suffix}`,
    makeModel: 'Toyota Camry',
    ownerName: `Subject ${suffix}`,
    customerId: customer._id,
  })
  return { customerId: String(customer._id), vehicleId: String(vehicle._id) }
}

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

/* ================================================================ exemptions */

describe('erasure exemptions (contract)', () => {
  it('keeps tax, accounting, ZATCA and the audit trail off the erasable list', () => {
    for (const cls of ['invoice', 'payment', 'zatca', 'accounting', 'audit_log'] as const) {
      expect(ERASURE_EXEMPT_CLASSES.has(cls)).toBe(true)
      expect(isErasable(cls)).toBe(false)
    }
    expect(isErasable('customer_pii')).toBe(true)
    expect(isErasable('vehicle')).toBe(true)
  })
})

/* =================================================================== consent */

describe('consent records', () => {
  const PATH = '/privacy/consent'

  it('stamps grantedAt on a grant, and withdrawnAt (clearing the grant) on a withdrawal', async () => {
    const owner = await tok('owner')
    const { customerId } = await makeSubject(owner, '1001')

    const granted = await create(PATH, owner, { customerId, purpose: 'marketing', granted: true, channel: 'web_form' })
    expect(granted.granted).toBe(true)
    expect(granted.grantedAt).not.toBeNull()
    expect(granted.withdrawnAt).toBeNull()

    const withdrawn = await call('PATCH', `${PATH}/${granted._id}`, owner, { granted: false })
    expect(withdrawn.statusCode, withdrawn.body).toBe(200)
    const w = withdrawn.json() as Json
    expect(w.granted).toBe(false)
    expect(w.withdrawnAt).not.toBeNull()

    const regranted = await call('PATCH', `${PATH}/${granted._id}`, owner, { granted: true })
    const r = regranted.json() as Json
    expect(r.granted).toBe(true)
    expect(r.withdrawnAt).toBeNull()
  })

  it('refuses a second standing for the same subject and purpose (409)', async () => {
    const owner = await tok('owner')
    const { customerId } = await makeSubject(owner, '1002')
    await create(PATH, owner, { customerId, purpose: 'marketing', granted: true })
    const again = await call('POST', PATH, owner, { customerId, purpose: 'marketing', granted: false })
    expect(again.statusCode).toBe(409)
  })

  it('refuses a consent recorded against a customer this tenant does not have (404)', async () => {
    const owner = await tok('owner')
    const res = await call('POST', PATH, owner, { customerId: ABSENT_CUSTOMER, purpose: 'profiling', granted: true })
    expect(res.statusCode).toBe(404)
  })
})

/* =========================================================== DSR lifecycle */

describe('data-subject request lifecycle', () => {
  const PATH = '/privacy/requests'

  it('starts every request received, with a DSR code', async () => {
    const owner = await tok('owner')
    const row = await create(PATH, owner, { requestType: 'access', subjectName: 'Walk-in requester' })
    expect(row.status).toBe('received')
    expect(String(row.code)).toMatch(/^DSR-[0-9A-Z]{6}$/)
    expect(row.verifiedAt).toBeNull()
  })

  it('refuses a jump straight to completed, and stamps each step it does allow', async () => {
    const owner = await tok('owner')
    const row = await create(PATH, owner, { requestType: 'access', subjectName: 'Verified requester' })

    const jump = await call('PATCH', `${PATH}/${row._id}`, owner, { status: 'completed' })
    expect(jump.statusCode).toBe(422)

    const v = (await call('PATCH', `${PATH}/${row._id}`, owner, { status: 'verifying' })).json() as Json
    expect(v.verifiedAt).not.toBeNull()
    const s = (await call('PATCH', `${PATH}/${row._id}`, owner, { status: 'in_progress' })).json() as Json
    expect(s.startedAt).not.toBeNull()
    const c = (await call('PATCH', `${PATH}/${row._id}`, owner, { status: 'completed' })).json() as Json
    expect(c.completedAt).not.toBeNull()
  })

  it('needs a reason to reject', async () => {
    const owner = await tok('owner')
    const row = await create(PATH, owner, { requestType: 'access', subjectName: 'Unproven requester' })
    const noReason = await call('PATCH', `${PATH}/${row._id}`, owner, { status: 'rejected' })
    expect(noReason.statusCode).toBe(422)
    const withReason = await call('PATCH', `${PATH}/${row._id}`, owner, {
      status: 'rejected',
      rejectionReason: 'Could not verify the requester is the data subject.',
    })
    expect(withReason.statusCode).toBe(200)
    expect((withReason.json() as Json).rejectedAt).not.toBeNull()
  })

  it('refuses to complete an erasure with no matched customer', async () => {
    const owner = await tok('owner')
    const row = await create(PATH, owner, { requestType: 'erasure', subjectName: 'Unmatched' })
    await call('PATCH', `${PATH}/${row._id}`, owner, { status: 'verifying' })
    await call('PATCH', `${PATH}/${row._id}`, owner, { status: 'in_progress' })
    const done = await call('PATCH', `${PATH}/${row._id}`, owner, { status: 'completed' })
    expect(done.statusCode).toBe(422)
    expect((done.json() as Json).error).toMatchObject({ field: 'customerId' })
  })
})

/* ================================================================== erasure */

describe('erasure on a completed request', () => {
  const PATH = '/privacy/requests'

  async function completeErasure(owner: string, customerId: string) {
    const row = await create(PATH, owner, { requestType: 'erasure', subjectName: 'Erase me', customerId })
    await call('PATCH', `${PATH}/${row._id}`, owner, { status: 'verifying' })
    await call('PATCH', `${PATH}/${row._id}`, owner, { status: 'in_progress' })
    const done = await call('PATCH', `${PATH}/${row._id}`, owner, { status: 'completed' })
    expect(done.statusCode, done.body).toBe(200)
    return done.json() as Json
  }

  it('anonymises the subject and lists the exempt classes it kept', async () => {
    const owner = await tok('owner')
    const { customerId, vehicleId } = await makeSubject(owner, '2001')

    const done = await completeErasure(owner, customerId)
    expect(Number(done.recordsAffected)).toBeGreaterThanOrEqual(2) // the customer + the vehicle
    const kept = (done.exemptionsApplied as Array<{ dataClass: string }>).map((e) => e.dataClass)
    expect(kept).toEqual(expect.arrayContaining(['invoice', 'payment', 'zatca', 'accounting', 'audit_log']))

    const [customer] = await read((tx) => tx.select().from(customers).where(eq(customers.id, customerId)))
    expect(customer?.name).toBe('Erased subject')
    expect(customer?.phone).toBe(customerId.toLowerCase())
    expect(customer?.email).toBe(`erased+${customerId.toLowerCase()}@erased.invalid`)
    expect(customer?.notes).toBeNull()

    const [vehicle] = await read((tx) => tx.select().from(vehicles).where(eq(vehicles.id, vehicleId)))
    expect(vehicle?.ownerName).toBeNull()
  })

  it('is idempotent: a second anonymise lands the same bytes', async () => {
    const owner = await tok('owner')
    const { customerId } = await makeSubject(owner, '2002')
    await completeErasure(owner, customerId)

    const [first] = await read((tx) => tx.select().from(customers).where(eq(customers.id, customerId)))
    /* Run the anonymiser again directly: completed is terminal, so the request
     * will not re-run it, but the operation itself must be safe to repeat. An
     * already-erased subject is matched by nothing, so the second run touches
     * no row — not even to bump its version. */
    const affected = await read((tx) => anonymiseSubject(tx, customerId))
    expect(affected).toBe(0)
    const [second] = await read((tx) => tx.select().from(customers).where(eq(customers.id, customerId)))
    expect(second).toEqual(first)
  })

  it('never touches an exempt record: a tax invoice keeps the subject’s name', async () => {
    const owner = await tok('owner')
    /* A seeded customer who has at least one invoice — a real tax record. */
    const [invoiceRow] = await read((tx) =>
      tx
        .select({ id: invoices.id, customerId: invoices.customerId, customerName: invoices.customerName, total: invoices.totalHalalas })
        .from(invoices)
        .where(and(isNull(invoices.deletedAt)))
        .limit(50),
    ).then((rows) => rows.filter((r) => r.customerId))
    expect(invoiceRow, 'the seed should carry at least one invoice linked to a customer').toBeDefined()
    const subjectId = invoiceRow.customerId as string
    const nameBefore = invoiceRow.customerName

    await completeErasure(owner, subjectId)

    const [after] = await read((tx) =>
      tx
        .select({ customerName: invoices.customerName, total: invoices.totalHalalas })
        .from(invoices)
        .where(eq(invoices.id, invoiceRow.id)),
    )
    expect(after?.customerName).toBe(nameBefore) // the tax record is untouched
    expect(after?.total).toBe(invoiceRow.total)

    /* And the customer themselves is anonymised, so the erasure did happen. */
    const [customer] = await read((tx) => tx.select().from(customers).where(eq(customers.id, subjectId)))
    expect(customer?.name).toBe('Erased subject')
  })
})
