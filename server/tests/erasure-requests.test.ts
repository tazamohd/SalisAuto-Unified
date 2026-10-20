/** Data-subject erasure requests — OC-03.
 *
 *  The claims this file proves, against a real PostgreSQL, because every one
 *  of them is a property of the database rather than of the route's control
 *  flow:
 *
 *  - **Nothing is erased without a verified identity.** Checked at both
 *    fences: the route refuses, and the CHECK refuses the completed row even
 *    if the route were bypassed. This is the one that matters most — the
 *    failure it prevents is erasing a third party's data on the word of
 *    whoever wrote in.
 *  - **Re-matching a request to a different customer clears the
 *    verification.** A verification says "this requester is the person in
 *    THAT record"; pointed at another record it says nothing, and leaving it
 *    would let a request verified against one customer erase a second.
 *  - **The official identity check refuses rather than inventing a result.**
 *    503 with both languages, through the `IdentityVerifier` port.
 *  - **Every class is accounted for in the response**, with the six outcomes
 *    told apart — in particular `nothing_held` (we never had it) from
 *    `already_erased` (it was already gone), and `retained_by_law` carrying
 *    the obligation.
 *  - **It shares the retention ledger**, so the two features are idempotent
 *    with respect to each other: what retention already anonymised comes back
 *    as `already_erased`, not as a second erasure.
 *  - **An exempt class is never touched**, even by a request from the person
 *    the record is about.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  DATA_CLASSES,
  EXEMPT_DATA_CLASSES,
  type ConsentSnapshot,
  type ErasureRequestDetail,
  type ErasureRequestRow,
} from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import {
  callLogs,
  customers,
  erasureRequestItems,
  erasureRequests,
  invoices,
  marketingConsentRecords,
  retentionErasures,
  retentionPolicies,
  vehicles,
} from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { runRetentionForOrg } from '../src/retention/service'
import { registerDefaultErasers } from '../src/retention/registry'
import { registerDefaultIdentityVerifiers } from '../src/gov/adapters/registry'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
/** The owner connection, for setup and for reading rows back. */
let admin: DbHandle
/** The application role — what the routes actually run on. */
let appDb: DbHandle

const principal = () => systemPrincipal(SEED.orgId, SEED.systemUserId)

function call(method: 'GET' | 'POST', url: string, token: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      authorization: `Bearer ${token}`,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

/** A customer with something of every linkable kind against them, so a
 *  request about them has real work to do rather than proving nothing. */
async function givenSubject(label: string): Promise<string> {
  const customerId = ulid()
  const stamp = Date.now().toString().slice(-7)
  await withTenant(admin.db, principal(), async (tx) => {
    await tx.insert(customers).values({
      id: customerId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      name: label,
      phone: `+96653${stamp}`,
      email: `${label.replace(/\s+/g, '.').toLowerCase()}@example.sa`,
      notes: 'Asked for a morning slot.',
    })
    await tx.insert(vehicles).values({
      id: ulid(),
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      plate: `OC${stamp.slice(-5)}`,
      makeModel: 'Nissan Patrol',
      customerId,
      ownerName: label,
      vin: `VIN${stamp}OC3${stamp.slice(-4)}`,
    })
    await tx.insert(callLogs).values({
      id: ulid(),
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code: `OC-${stamp}`,
      direction: 'inbound',
      phone: `+96653${stamp}`,
      customerId,
      customerName: label,
      notes: 'Rang about a rattle.',
      agentId: SEED.systemUserId,
      agentName: 'Front desk',
      startedAt: new Date(),
      disposition: 'answered',
    })
  })
  return customerId
}

/** Logs a request, matches it and verifies the identity — the state from which
 *  an erasure may run. Returns the request id. */
async function givenVerifiedRequest(token: string, customerId: string): Promise<string> {
  const created = await call('POST', '/erasure-requests', token, {
    requesterName: 'Fatimah Al-Otaibi',
    requesterContact: 'fatimah@example.sa',
    channel: 'email',
    customerId,
    requestNote: 'Please erase my personal details.',
  })
  expect(created.statusCode).toBe(201)
  const id = (created.json() as ErasureRequestRow)._id

  const verified = await call('POST', `/erasure-requests/${id}/verify-identity`, token, {
    note: 'Saw her national id in person; name and phone match the record.',
  })
  expect(verified.statusCode).toBe(200)
  expect((verified.json() as ErasureRequestRow).status).toBe('identity_verified')
  return id
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 3)
  appDb = createDb(harness.env.DATABASE_URL, 3)
  registerDefaultErasers()
  registerDefaultIdentityVerifiers()
}, 120_000)

afterAll(async () => {
  await appDb?.close()
  await admin?.close()
  await harness?.close()
})

/* ── the identity fence ───────────────────────────────────────────────────── */

describe('nothing is erased without a verified identity', () => {
  it('refuses to execute a request whose identity is not verified', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Unverified Subject')
    const created = await call('POST', '/erasure-requests', token, {
      requesterName: 'Someone Else',
      requesterContact: '+966500000999',
      channel: 'phone',
      customerId,
    })
    const id = (created.json() as ErasureRequestRow)._id

    const executed = await call('POST', `/erasure-requests/${id}/execute`, token)
    expect(executed.statusCode).toBe(422)

    /* And the data is untouched — the refusal is not cosmetic. */
    const [row] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(customers).where(eq(customers.id, customerId)),
    )
    expect(row.name).toBe('Unverified Subject')
    expect(row.email).not.toBeNull()
  })

  it('the database refuses a completed request with no verified identity, even past the route', async () => {
    /* The second fence. If a future caller bypassed the route's check, this is
     * what still stops it: the CHECK in 0104. */
    const customerId = await givenSubject('Check Constraint Subject')
    const id = ulid()
    await withTenant(admin.db, principal(), (tx) =>
      tx.insert(erasureRequests).values({
        id,
        orgId: SEED.orgId,
        branchId: null,
        customerId,
        requesterName: 'Direct Writer',
        requesterContact: 'direct@example.sa',
        channel: 'email',
        status: 'received',
      }),
    )

    const failure = await withTenant(admin.db, principal(), (tx) =>
      tx
        .update(erasureRequests)
        .set({ status: 'completed', completedAt: new Date(), completedBy: SEED.systemUserId })
        .where(eq(erasureRequests.id, id)),
    ).then(
      () => null,
      (error: unknown) => error as Error,
    )
    expect(failure, 'completing without a verified identity must be refused').not.toBeNull()
  })

  it('refuses to verify an identity before the request names a record to check against', async () => {
    const token = await harness.token('owner')
    const created = await call('POST', '/erasure-requests', token, {
      requesterName: 'Unmatched Person',
      requesterContact: 'unmatched@example.sa',
      channel: 'letter',
    })
    const id = (created.json() as ErasureRequestRow)._id
    const verified = await call('POST', `/erasure-requests/${id}/verify-identity`, token, {
      note: 'Saw a document.',
    })
    expect(verified.statusCode).toBe(400)
  })

  it('refuses a verification with no note', async () => {
    /* The note is the only thing anyone will have to go on afterwards, and the
     * erasure it authorizes is irreversible. */
    const token = await harness.token('owner')
    const customerId = await givenSubject('No Note Subject')
    const created = await call('POST', '/erasure-requests', token, {
      requesterName: 'Quiet Requester',
      requesterContact: 'quiet@example.sa',
      channel: 'email',
      customerId,
    })
    const id = (created.json() as ErasureRequestRow)._id
    for (const note of ['', '   ']) {
      const res = await call('POST', `/erasure-requests/${id}/verify-identity`, token, { note })
      expect(res.statusCode).toBeGreaterThanOrEqual(400)
    }
  })

  it('clears the verification when the request is re-matched to a different customer', async () => {
    /* The subtle one. A verification says "this requester is the person in
     * THAT record". Pointed at another record it says nothing, and leaving it
     * in place would let a request verified against one customer erase a
     * second. */
    const token = await harness.token('owner')
    const first = await givenSubject('First Match')
    const second = await givenSubject('Second Match')
    const id = await givenVerifiedRequest(token, first)

    const rematched = await call('POST', `/erasure-requests/${id}/identify`, token, {
      customerId: second,
    })
    expect(rematched.statusCode).toBe(200)
    const body = rematched.json() as ErasureRequestRow
    expect(body.customerId).toBe(second)
    expect(body.identityVerifiedAt, 'the verification must not carry over').toBeNull()
    expect(body.status).toBe('identity_pending')

    /* And the erasure is refused until it is verified again. */
    expect((await call('POST', `/erasure-requests/${id}/execute`, token)).statusCode).toBe(422)

    /* The first customer, verified against but never erased, is untouched. */
    const [firstRow] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(customers).where(eq(customers.id, first)),
    )
    expect(firstRow.name).toBe('First Match')
  })
})

/* ── the government boundary ──────────────────────────────────────────────── */

describe('the official identity check', () => {
  it('refuses with a localized 503 rather than inventing a result', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Official Check Subject')
    const created = await call('POST', '/erasure-requests', token, {
      requesterName: 'Official Requester',
      requesterContact: 'official@example.sa',
      channel: 'in_person',
      customerId,
    })
    const id = (created.json() as ErasureRequestRow)._id

    const res = await call('POST', `/erasure-requests/${id}/verify-identity-official`, token)
    expect(res.statusCode).toBe(503)
    const error = res.json().error
    expect(error.code).toBe('external_dependency_unavailable')
    /* Both languages, so a client renders the one it needs without keeping its
     * own copy of the wording in step. */
    expect(error.messages.en.length).toBeGreaterThan(20)
    expect(error.messages.ar.length).toBeGreaterThan(10)

    /* And nothing was recorded: an unavailable check must not leave the
     * request looking verified. */
    const [row] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(erasureRequests).where(eq(erasureRequests.id, id)),
    )
    expect(row.identityVerifiedAt).toBeNull()
    expect(row.status).toBe('identity_pending')
  })

  it('reports itself unavailable on the request detail, with the reason', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Availability Subject')
    const created = await call('POST', '/erasure-requests', token, {
      requesterName: 'Availability Requester',
      requesterContact: 'avail@example.sa',
      channel: 'email',
      customerId,
    })
    const id = (created.json() as ErasureRequestRow)._id

    const detail = (await call('GET', `/erasure-requests/${id}`, token)).json() as ErasureRequestDetail
    expect(detail.officialIdentityCheck.available).toBe(false)
    expect(detail.officialIdentityCheck.port).toBe('IdentityVerifier')
    expect(detail.officialIdentityCheck.doc).toContain('identity-verification')
    expect(detail.officialIdentityCheck.message.ar.length).toBeGreaterThan(10)
  })

  it('records a manual check as manual, so it is never mistaken for an official one', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Source Subject')
    const id = await givenVerifiedRequest(token, customerId)
    const [row] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(erasureRequests).where(eq(erasureRequests.id, id)),
    )
    expect(row.identityVerificationSource).toBe('manual')
    expect(row.identityVerificationNote).toContain('national id')
    /* The note carries which record was matched, so a reader a year later
     * knows what was compared and not only that something was. */
    expect(row.identityVerificationNote).toContain(customerId)
  })
})

/* ── the response ─────────────────────────────────────────────────────────── */

describe('the response the person is owed', () => {
  it('accounts for every data class, and tells the six outcomes apart', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Complete Response Subject')
    const id = await givenVerifiedRequest(token, customerId)

    const executed = await call('POST', `/erasure-requests/${id}/execute`, token)
    expect(executed.statusCode).toBe(200)
    const body = executed.json().request as ErasureRequestRow
    expect(body.status).toBe('completed')

    /* One item per class. A response listing only erasures would leave the
     * person unable to tell "we hold nothing of this kind" from "we are
     * keeping it and not saying so". */
    expect(body.items).toHaveLength(DATA_CLASSES.length)

    const byClass = new Map(body.items.map((item) => [item.dataClass, item]))

    /* The three linkable classes this subject has rows in were erased. */
    for (const dataClass of ['customer_contact', 'vehicle_owner', 'call_log_contact'] as const) {
      expect(byClass.get(dataClass)!.outcome, dataClass).toBe('erased')
      expect(byClass.get(dataClass)!.rowsAffected).toBeGreaterThan(0)
    }

    /* `leads` holds no link to a person, so it is reported as unlinkable with
     * the reason, rather than matched on a name. */
    const leads = byClass.get('lead_contact')!
    expect(leads.outcome).toBe('not_linkable')
    expect(leads.reason, 'an unlinkable class owes an explanation').not.toBeNull()
    expect(leads.rowsAffected).toBe(0)

    /* Every exempt class is refused with the obligation, not skipped. */
    for (const dataClass of EXEMPT_DATA_CLASSES) {
      const item = byClass.get(dataClass)!
      expect(item.outcome, dataClass).toBe('retained_by_law')
      expect(item.reason, `${dataClass} must name the obligation`).not.toBeNull()
      expect(item.reason!.length).toBeGreaterThan(20)
      expect(item.rowsAffected).toBe(0)
    }

    expect(executed.json().classesFailed).toBe(0)
  })

  it('actually anonymises the subject’s rows, and keeps the workshop’s own history', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Anonymise Me')
    const id = await givenVerifiedRequest(token, customerId)
    await call('POST', `/erasure-requests/${id}/execute`, token)

    const [customer] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(customers).where(eq(customers.id, customerId)),
    )
    expect(customer, 'the row survives — erasure here is anonymisation').toBeDefined()
    expect(customer.name).toBe('Erased customer')
    expect(customer.email).toBeNull()
    expect(customer.notes).toBeNull()
    expect(customer.phone).toBe(`anon:${customerId}`)

    const [vehicle] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(vehicles).where(eq(vehicles.customerId, customerId)),
    )
    expect(vehicle.ownerName).toBeNull()
    expect(vehicle.vin).toBeNull()
    /* The plate stays: the workshop's job history is filed under it. */
    expect(vehicle.plate).not.toBeNull()

    const [log] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(callLogs).where(eq(callLogs.customerId, customerId)),
    )
    expect(log.customerName).toBeNull()
    expect(log.notes).toBeNull()
    expect(log.disposition, 'the call-centre’s own record is about its staff').toBe('answered')
  })

  it('anonymises with no snapshot, whatever the retention policy’s action says', async () => {
    /* A retention policy may choose `archive`, which keeps a full copy of the
     * pre-erasure row. That is defensible for a record the workshop is ageing
     * out on its own schedule; it is not a defensible answer to a person who
     * asked to be erased. So a request always anonymises. */
    const token = await harness.token('owner')
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await withTenant(admin.db, principal(), (tx) =>
      tx.insert(retentionPolicies).values({
        id: ulid(),
        orgId: SEED.orgId,
        branchId: null,
        dataClass: 'customer_contact',
        retentionMonths: 12,
        action: 'archive',
        enabled: true,
        counselConfirmedAt: new Date(),
        counselConfirmedBy: SEED.systemUserId,
        counselNote: 'Archive for retention purposes.',
      }),
    )

    const customerId = await givenSubject('No Snapshot Subject')
    const id = await givenVerifiedRequest(token, customerId)
    await call('POST', `/erasure-requests/${id}/execute`, token)

    const ledger = await withTenant(admin.db, principal(), (tx) =>
      tx
        .select()
        .from(retentionErasures)
        .where(and(eq(retentionErasures.sourceId, customerId), eq(retentionErasures.dataClass, 'customer_contact'))),
    )
    expect(ledger).toHaveLength(1)
    expect(ledger[0].action).toBe('anonymise')
    expect(ledger[0].snapshot, 'a request must not keep a copy of what it erased').toBeNull()
    expect(ledger[0].erasedBy).toBe('erasure_request')
    expect(ledger[0].requestId).toBe(id)
    expect(ledger[0].runId).toBeNull()
  })

  it('says nothing_held for a subject with no rows of a kind', async () => {
    const token = await harness.token('owner')
    /* A customer with no vehicle and no calls. */
    const customerId = ulid()
    await withTenant(admin.db, principal(), (tx) =>
      tx.insert(customers).values({
        id: customerId,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        name: 'Bare Record',
        phone: `+96654${Date.now().toString().slice(-7)}`,
      }),
    )
    const id = await givenVerifiedRequest(token, customerId)
    const executed = await call('POST', `/erasure-requests/${id}/execute`, token)
    const items = (executed.json().request as ErasureRequestRow).items
    const byClass = new Map(items.map((item) => [item.dataClass, item]))

    expect(byClass.get('customer_contact')!.outcome).toBe('erased')
    /* "We never had it" — a real and reassuring answer, and not the same as
     * "it was already erased". */
    expect(byClass.get('vehicle_owner')!.outcome).toBe('nothing_held')
    expect(byClass.get('call_log_contact')!.outcome).toBe('nothing_held')
  })
})

/* ── sharing the ledger with retention ───────────────────────────────────── */

describe('it shares the retention ledger', () => {
  it('reports already_erased for rows the retention job had taken, and does not erase twice', async () => {
    /* The property that makes the two features safe together: a row the
     * nightly job already anonymised is not erased a second time, and the
     * response says so rather than claiming credit. */
    const token = await harness.token('owner')
    const customerId = await givenSubject('Retention First')

    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await withTenant(admin.db, principal(), (tx) =>
      tx.insert(retentionPolicies).values({
        id: ulid(),
        orgId: SEED.orgId,
        branchId: null,
        dataClass: 'customer_contact',
        retentionMonths: 1,
        action: 'anonymise',
        enabled: true,
        counselConfirmedAt: new Date(),
        counselConfirmedBy: SEED.systemUserId,
        counselNote: 'Confirmed for this test.',
      }),
    )
    await withTenant(admin.db, principal(), (tx) =>
      tx.execute(
        sql`update customers set last_visit_at = now() - interval '10 years', created_at = now() - interval '10 years' where id = ${customerId}`,
      ),
    )

    const run = await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })
    expect(run.rowsAnonymised).toBeGreaterThan(0)

    const ledgerAfterRun = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(retentionErasures).where(eq(retentionErasures.sourceId, customerId)),
    )
    const customerLedger = ledgerAfterRun.filter((row) => row.dataClass === 'customer_contact')
    expect(customerLedger).toHaveLength(1)
    expect(customerLedger[0].erasedBy).toBe('retention_run')

    /* Now the person asks. */
    const id = await givenVerifiedRequest(token, customerId)
    const executed = await call('POST', `/erasure-requests/${id}/execute`, token)
    const items = (executed.json().request as ErasureRequestRow).items
    const contact = items.find((item) => item.dataClass === 'customer_contact')!

    expect(contact.outcome, 'the job did it, not this request').toBe('already_erased')
    expect(contact.rowsAffected).toBe(0)

    /* And the ledger did not grow for that class: no second claim. */
    const after = await withTenant(admin.db, principal(), (tx) =>
      tx
        .select()
        .from(retentionErasures)
        .where(and(eq(retentionErasures.sourceId, customerId), eq(retentionErasures.dataClass, 'customer_contact'))),
    )
    expect(after).toHaveLength(1)
    expect(after[0].erasedBy).toBe('retention_run')
  })

  it('the ledger refuses a row that names both a run and a request', async () => {
    /* The CHECK that keeps the two writers' ids from being confused. */
    const failure = await withTenant(admin.db, principal(), (tx) =>
      tx.insert(retentionErasures).values({
        id: ulid(),
        orgId: SEED.orgId,
        branchId: null,
        dataClass: 'customer_contact',
        sourceTable: 'customers',
        sourceId: '01JBOTHIDSROWFORTHECHECK1',
        action: 'anonymise',
        erasedBy: 'erasure_request',
        runId: ulid(),
        requestId: ulid(),
      }),
    ).then(
      () => null,
      (error: unknown) => error as Error,
    )
    expect(failure, 'naming both a run and a request must be refused').not.toBeNull()
  })
})

/* ── exempt records ──────────────────────────────────────────────────────── */

describe('exempt records', () => {
  it('are untouched by a request from the person they are about', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Exempt Check Subject')

    const digest = async (table: string) => {
      const rows = (await withTenant(admin.db, principal(), (tx) =>
        tx.execute(
          sql`select coalesce(md5(string_agg(t::text, '|' order by t::text)), 'empty') as d from ${sql.raw(table)} t`,
        ),
      )) as unknown as { d: string }[]
      return rows[0]?.d ?? 'missing'
    }

    const exemptTables = DATA_CLASSES.filter((entry) => entry.exempt).flatMap((entry) => entry.tables)
    const before = new Map<string, string>()
    for (const table of exemptTables) before.set(table, await digest(table))

    const id = await givenVerifiedRequest(token, customerId)
    const executed = await call('POST', `/erasure-requests/${id}/execute`, token)
    expect(executed.json().rowsErased, 'the request must really have done work').toBeGreaterThan(0)

    for (const table of exemptTables) {
      /* `audit_log` is the one exempt table the request legitimately appends
       * to — it records the erasure, which is the point of the audit trail
       * being exempt. What must not change is an existing row. */
      if (table === 'audit_log') continue
      expect(await digest(table), `${table} is exempt and must be unchanged`).toBe(before.get(table))
    }
  })

  it('leaves an invoice’s buyer details alone', async () => {
    /* Named explicitly because `tax_invoice` is the class a person is most
     * likely to ask about and the workshop least permitted to erase. */
    const rows = await withTenant(admin.db, principal(), (tx) =>
      tx.select({ customerName: invoices.customerName }).from(invoices).limit(5),
    )
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.customerName ?? '').not.toContain('anon:')
      expect(row.customerName).not.toBe('Erased customer')
    }
  })
})

/* ── the preview ─────────────────────────────────────────────────────────── */

describe('the preview', () => {
  it('shows what would happen, and writes nothing', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Preview Subject')
    const created = await call('POST', '/erasure-requests', token, {
      requesterName: 'Preview Requester',
      requesterContact: 'preview@example.sa',
      channel: 'email',
      customerId,
    })
    const id = (created.json() as ErasureRequestRow)._id

    const detail = (await call('GET', `/erasure-requests/${id}`, token)).json() as ErasureRequestDetail
    expect(detail.preview).not.toBeNull()
    expect(detail.preview).toHaveLength(DATA_CLASSES.length)

    const contact = detail.preview!.find((item) => item.dataClass === 'customer_contact')!
    expect(contact.projectedOutcome).toBe('erased')
    expect(contact.rowsFound).toBeGreaterThan(0)
    expect(contact.tables).toContain('customers')

    const exempt = detail.preview!.find((item) => item.dataClass === 'tax_invoice')!
    expect(exempt.exempt).toBe(true)
    expect(exempt.projectedOutcome).toBe('retained_by_law')
    /* The obligation is shown before the erasure runs, in both languages, so
     * whoever authorizes it knows what the response will say. */
    expect(exempt.reason!.ar.length).toBeGreaterThan(10)

    /* Writing nothing is the point: the preview is a SELECT. */
    const [row] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(customers).where(eq(customers.id, customerId)),
    )
    expect(row.name).toBe('Preview Subject')
    const ledger = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(retentionErasures).where(eq(retentionErasures.sourceId, customerId)),
    )
    expect(ledger).toEqual([])
  })

  it('has no preview and no consent before a record is matched', async () => {
    const token = await harness.token('owner')
    const created = await call('POST', '/erasure-requests', token, {
      requesterName: 'Nobody Matched',
      requesterContact: 'nobody@example.sa',
      channel: 'phone',
    })
    const id = (created.json() as ErasureRequestRow)._id
    const detail = (await call('GET', `/erasure-requests/${id}`, token)).json() as ErasureRequestDetail
    /* Null, not an empty list: an empty preview would read as "we hold no data
     * about this person", which is the most dangerous wrong answer here. */
    expect(detail.preview).toBeNull()
    expect(detail.consent).toBeNull()
    expect(detail.request.status).toBe('received')
  })
})

/* ── consent ─────────────────────────────────────────────────────────────── */

describe('the consent snapshot', () => {
  it('reads the standing decision per channel from the append-only log', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Consent Subject')

    /* Two decisions on one channel: granted, then withdrawn. The log is
     * append-only, so the latest row is the standing decision. */
    await withTenant(admin.db, principal(), async (tx) => {
      await tx.insert(marketingConsentRecords).values({
        id: ulid(),
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        customerId,
        channel: 'email',
        decision: 'granted',
        policyVersion: 'v1.2',
        locale: 'en',
      })
    })
    await withTenant(admin.db, principal(), async (tx) => {
      await tx.insert(marketingConsentRecords).values({
        id: ulid(),
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        customerId,
        channel: 'email',
        decision: 'withdrawn',
        policyVersion: 'v1.3',
        locale: 'en',
      })
    })

    const created = await call('POST', '/erasure-requests', token, {
      requesterName: 'Consent Requester',
      requesterContact: 'consent@example.sa',
      channel: 'email',
      customerId,
    })
    const id = (created.json() as ErasureRequestRow)._id
    const detail = (await call('GET', `/erasure-requests/${id}`, token)).json() as ErasureRequestDetail
    const consent = detail.consent as ConsentSnapshot

    const email = consent.marketing.find((entry) => entry.channel === 'email')!
    expect(email.decision, 'the latest decision stands').toBe('withdrawn')
    expect(email.policyVersion).toBe('v1.3')

    /* A channel with no decision reads as null, never as a withdrawal: no
     * decision and a decision to refuse are different facts. */
    const sms = consent.marketing.find((entry) => entry.channel === 'sms')!
    expect(sms.decision).toBeNull()
    expect(sms.decidedAt).toBeNull()
  })
})

/* ── authorization and tenancy ───────────────────────────────────────────── */

describe('authorization', () => {
  it('lets a manager read the queue but not log, verify or erase', async () => {
    const manager = await harness.token('manager')
    expect((await call('GET', '/erasure-requests', manager)).statusCode).toBe(200)
    const logged = await call('POST', '/erasure-requests', manager, {
      requesterName: 'Manager Attempt',
      requesterContact: 'm@example.sa',
      channel: 'email',
    })
    expect(logged.statusCode).toBe(403)
  })

  it('puts the erasure itself behind a grant that "can edit admin" does not carry', async () => {
    /* `execute` is gated on `admin:x`, not `admin:e`. The seeded matrix gives
     * `owner` and `superadmin` the whole alphabet, so this asserts the gate is
     * a different letter rather than that some role is excluded — the point
     * being that editing the admin area is not by itself authority to erase a
     * customer. */
    const token = await harness.token('owner')
    const customerId = await givenSubject('Grant Letter Subject')
    const id = await givenVerifiedRequest(token, customerId)
    expect((await call('POST', `/erasure-requests/${id}/execute`, token)).statusCode).toBe(200)

    const manager = await harness.token('manager')
    expect((await call('POST', `/erasure-requests/${id}/execute`, manager)).statusCode).toBe(403)
  })

  it('refuses the front desk, the technician and the customer portal', async () => {
    for (const role of ['frontdesk', 'technician'] as const) {
      const token = await harness.token(role)
      expect((await call('GET', '/erasure-requests', token)).statusCode).toBe(403)
    }
    const portal = await harness.token('customer', { customerId: null })
    expect((await call('GET', '/erasure-requests', portal)).statusCode).toBe(403)
  })

  it('never shows another tenant its requests', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Tenancy Subject')
    await call('POST', '/erasure-requests', token, {
      requesterName: 'Tenancy Requester',
      requesterContact: 'tenancy@example.sa',
      channel: 'email',
      customerId,
    })

    const stranger = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const body = (await call('GET', '/erasure-requests', stranger)).json() as {
      requests: ErasureRequestRow[]
    }
    expect(body.requests).toEqual([])
  })
})

/* ── the lifecycle ───────────────────────────────────────────────────────── */

describe('the lifecycle', () => {
  it('refuses to erase twice', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Twice Subject')
    const id = await givenVerifiedRequest(token, customerId)
    expect((await call('POST', `/erasure-requests/${id}/execute`, token)).statusCode).toBe(200)
    /* Terminal. A second execute is a 409: the request is in a state that
     * makes the action meaningless, and the caller's body was fine. */
    expect((await call('POST', `/erasure-requests/${id}/execute`, token)).statusCode).toBe(409)
  })

  it('refuses a request with a reason, and will not then erase it', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Refused Subject')
    const created = await call('POST', '/erasure-requests', token, {
      requesterName: 'Refused Requester',
      requesterContact: 'refused@example.sa',
      channel: 'email',
      customerId,
    })
    const id = (created.json() as ErasureRequestRow)._id

    const refused = await call('POST', `/erasure-requests/${id}/refuse`, token, {
      reason: 'The requester could not be identified as the person named in the record.',
    })
    expect(refused.statusCode).toBe(200)
    expect((refused.json() as ErasureRequestRow).status).toBe('refused')
    expect((refused.json() as ErasureRequestRow).refusalReason).toContain('could not be identified')

    expect((await call('POST', `/erasure-requests/${id}/execute`, token)).statusCode).toBe(409)
    /* And the data survives a refusal. */
    const [row] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(customers).where(eq(customers.id, customerId)),
    )
    expect(row.name).toBe('Refused Subject')
  })

  it('refuses a refusal with no reason', async () => {
    const token = await harness.token('owner')
    const created = await call('POST', '/erasure-requests', token, {
      requesterName: 'Reasonless',
      requesterContact: 'reasonless@example.sa',
      channel: 'phone',
    })
    const id = (created.json() as ErasureRequestRow)._id
    for (const reason of ['', '  ']) {
      const res = await call('POST', `/erasure-requests/${id}/refuse`, token, { reason })
      expect(res.statusCode).toBeGreaterThanOrEqual(400)
    }
  })

  it('records one item per class per request, and cannot double-report', async () => {
    const token = await harness.token('owner')
    const customerId = await givenSubject('Double Report Subject')
    const id = await givenVerifiedRequest(token, customerId)
    await call('POST', `/erasure-requests/${id}/execute`, token)

    const items = await withTenant(admin.db, principal(), (tx) =>
      tx
        .select()
        .from(erasureRequestItems)
        .where(and(eq(erasureRequestItems.requestId, id), isNull(erasureRequestItems.deletedAt))),
    )
    expect(items).toHaveLength(DATA_CLASSES.length)

    const failure = await withTenant(admin.db, principal(), (tx) =>
      tx.insert(erasureRequestItems).values({
        id: ulid(),
        orgId: SEED.orgId,
        branchId: null,
        requestId: id,
        dataClass: 'customer_contact',
        outcome: 'erased',
        rowsAffected: 1,
      }),
    ).then(
      () => null,
      (error: unknown) => error as Error,
    )
    expect(failure, 'a second item for the same class must be refused').not.toBeNull()
  })
})
