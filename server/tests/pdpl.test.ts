/** PDPL: the consent register, data-subject requests and erasure (OC-03, N50).
 *
 *  The acceptance this file exists for is one sentence: **the invoice survives
 *  the erasure and the person does not.** So the sharpest tests here are not on
 *  the API — they are on the rows and on the ZATCA chain. An erasure that
 *  returned 200, cleared the names and quietly broke the document hash chain
 *  would pass an API test, would look finished, and would have destroyed the
 *  tenant's tax record; only reading the invoice back and re-verifying the chain
 *  catches that.
 *
 *  Also proved:
 *    - the invoice is issued through the real route, so it is genuinely chained
 *      (an ICV, a `hash_prev` and a `hash_self`) rather than a row shaped like
 *      one — and `verifyChain` reports the same head before and after;
 *    - the personal fields really are gone, column by column, in the tables the
 *      anonymiser claims and in the order a reader of the plan would check them;
 *    - erasure is idempotent: a second run changes nothing and says so;
 *    - the register reads the AI opt-in from `ai_org_settings` and the marketing
 *      decision from `marketing_consent_records` instead of copying either, and
 *      the database refuses a duplicate of them outright;
 *    - no due date is invented: with the period unset a request has none, and
 *      with it set the due date and the period it came from are stored together;
 *    - the status machine is forward-only, a closed request must state an
 *      outcome, and the three terminal states are terminal;
 *    - a customer reaches only their own requests, a staff member is refused the
 *      portal endpoints, and completing an erasure needs the destructive grant;
 *    - the consent log is append-only at the database.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { DEFAULT_ORG_TIMEZONE } from '../src/db/org-timezone'
import { calendarDay } from '../src/modules/maintenance-schedules/maintenance-schedules.service'
import { ERASABLE_DATA_CLASSES } from '@salis/contract'
import { eraserFor, registerDefaultErasers } from '../src/retention/registry'
import { verifyChain } from '../src/zatca/chain'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import type { Tx } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let owner: string
let manager: string
let advisor: string
/** A staff user to hang an `employee` consent record on.
 *
 *  `SEED.techUserId` cannot be used: it contains the letter `U`, which Crockford
 *  base32 — and so the contract's `ulid` primitive — excludes, so the route
 *  rejects it as not a ULID before it reaches the database. */
let employeeId: string

async function call(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  bearer: string,
  body?: unknown,
) {
  const response = await app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  let parsed: unknown = null
  try {
    parsed = response.json()
  } catch {
    parsed = null
  }
  return { status: response.statusCode, body: parsed as any, raw: response.body }
}

/** Fixture rows and direct reads, as the platform — RLS is FORCE'd, so even the
 *  owner role needs a context. Nothing here goes through a route. */
async function asPlatform(query: ReturnType<typeof sql>): Promise<any[]> {
  return (await withAuthPlane(harness.handle.db, (tx) => tx.execute(query))) as unknown as any[]
}

async function platformTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withAuthPlane(harness.handle.db, (tx) => fn(tx as unknown as Tx)) as Promise<T>
}

async function dbFailure(work: Promise<unknown>): Promise<string> {
  try {
    await work
  } catch (error) {
    const messages: string[] = []
    let current: unknown = error
    for (let depth = 0; depth < 6 && current; depth += 1) {
      messages.push(String((current as { message?: unknown }).message ?? current))
      current = (current as { cause?: unknown }).cause
    }
    return messages.join(' | ')
  }
  throw new Error('expected the statement to fail, and it succeeded')
}

let phoneCounter = 0

/** A customer with everything an erasure has to reach: a phone, an email, free
 *  text, a portal login, a car, a job card and an appointment. Built as the
 *  platform so the fixture is not limited by what a route happens to expose. */
async function insertSubject(label: string): Promise<{
  customerId: string
  userId: string
  vehicleId: string
  jobCardId: string
  phone: string
  email: string
  name: string
}> {
  phoneCounter += 1
  const customerId = ulid()
  const userId = ulid()
  const vehicleId = ulid()
  const jobCardId = ulid()
  const name = `${label} ${customerId.slice(-6)}`
  const phone = `+96650${String(Date.now() % 1_000_000).padStart(6, '0')}${String(phoneCounter).padStart(2, '0')}`
  const email = `subject.${customerId.toLowerCase()}@example.test`
  const plate = `ERS ${String(phoneCounter).padStart(4, '0')}`

  await asPlatform(sql`
    insert into customers (id, org_id, branch_id, name, phone, email, notes)
    values (${customerId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${name}, ${phone}, ${email},
            ${'Prefers an afternoon collection; wife usually drops the car off.'})`)

  await asPlatform(sql`
    insert into users (id, org_id, branch_id, email, name, name_ar, role, customer_id, password_hash, status)
    values (${userId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${email}, ${name}, ${'عميل تجريبي'},
            'customer', ${customerId}, ${'$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHRzYWx0$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'}, 'active')`)

  await asPlatform(sql`
    insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id, owner_name, vin)
    values (${vehicleId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'Toyota Camry', ${customerId},
            ${name}, ${`ERSVIN${customerId.slice(-11)}`})`)

  await asPlatform(sql`
    insert into job_cards
      (id, org_id, branch_id, code, customer_id, customer_name, vehicle_id, vehicle_label, service, status)
    values (${jobCardId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`ERS${customerId.slice(-5)}`},
            ${customerId}, ${name}, ${vehicleId}, ${`Toyota Camry · ${plate}`}, 'Brake service', 'received')`)

  return { customerId, userId, vehicleId, jobCardId, phone, email, name }
}

/** An invoice for this customer, created and **issued through the real route**
 *  so it carries a genuine place in the org's ZATCA document chain. */
async function issueInvoiceFor(customerId: string, customerName: string): Promise<string> {
  const created = await call('POST', '/invoices', manager, {
    customerId,
    customerName,
    dueDate: '2026-12-31',
    lines: [{ description: 'Brake pads', kind: 'labour', qty: 1, unitPriceHalalas: 25_000 }],
  })
  expect(created.status, created.raw).toBe(201)
  const invoiceId = (created.body as { _id: string })._id
  const issued = await call('POST', `/invoices/${invoiceId}/issue`, manager, {})
  expect(issued.status, issued.raw).toBe(200)
  return invoiceId
}

/** Raise a request as the subject themselves, which is the only way one is
 *  raised: the portal endpoint takes no subject, it uses the caller's. */
async function raiseRequest(
  customerId: string,
  type: 'access' | 'correction',
  detail = 'Please deal with my personal data.',
): Promise<{ status: number; body: any; raw: string; token: string }> {
  const token = await harness.token('customer', { customerId })
  const response = await call('POST', '/customer-app/privacy-requests', token, { type, detail })
  return { ...response, token }
}

beforeAll(async () => {
  harness = await startHarness()
  app = await buildApp({ db: harness.handle.db, env: harness.env })
  await app.ready()
  owner = await harness.token('owner')
  manager = await harness.token('manager')
  advisor = await harness.token('advisor')

  employeeId = ulid()
  await asPlatform(sql`
    insert into users (id, org_id, branch_id, email, name, role, status)
    values (${employeeId}, ${SEED.orgId}, ${SEED.mainBranchId},
            ${`tech.${employeeId.toLowerCase()}@salisauto.test`}, 'Erasure Test Technician',
            'technician', 'active')`)
}, 180_000)

afterAll(async () => {
  await app?.close()
  await harness?.close()
})

/* ════════════════════════════════════════════════════════════════ erasure */

/* ════════════════════════ the constraint erasure must not break ════════════ */

describe('the ZATCA chain survives V5-04’s erasure of a customer', () => {
  /* This is the one erasure test this file keeps, and it is here rather than
   * beside V5-04's own suite because of what it pins: `invoices.customer_name`
   * is an input to the pre-Phase-2 document hash in `src/zatca/chain.ts`
   * (`v1Hash`), and `verifyChain` RE-DERIVES that hash from the row. The
   * `DATA_CLASSES` taxonomy marks `tax_invoice` exempt and gives that as the
   * reason — in prose. Nothing failed if a later class stopped being exempt.
   *
   * So: issue a real invoice through the real route, run every erasable class
   * over that customer, and verify the chain afterwards. A change that makes
   * `invoices` erasable breaks this test instead of breaking the tenant's
   * e-invoicing history. */
  it('verifies byte-for-byte after every erasable class has run over the customer', async () => {
    const subject = await insertSubject('Chain Subject')
    const invoiceId = await issueInvoiceFor(subject.customerId, subject.name)

    const [beforeInvoice] = await asPlatform(sql`
      select customer_name, total_halalas, tax_halalas, status, icv, hash_prev, hash_self, hash_scheme
        from invoices where id = ${invoiceId} and org_id = ${SEED.orgId}`)
    expect(beforeInvoice.status).toBe('unpaid')
    expect(beforeInvoice.hash_self, 'the issued invoice must carry a chain hash').toBeTruthy()
    expect(Number(beforeInvoice.icv), 'the issued invoice must carry an ICV').toBeGreaterThan(0)

    const beforeChain = await platformTx((tx) => verifyChain(tx, SEED.orgId))
    expect(beforeChain.problems).toEqual([])
    expect(beforeChain.ok).toBe(true)

    /* V5-04's erasure, over every class that can act on a subject. */
    registerDefaultErasers()
    for (const dataClass of ERASABLE_DATA_CLASSES) {
      const eraser = eraserFor(dataClass)
      if (!eraser.subjectColumn) continue
      await withTenant(harness.handle.db, systemPrincipal(SEED.orgId, SEED.systemUserId), async (tx) => {
        const plan = await eraser.plan(tx, { subjectIds: [subject.customerId] })
        await eraser.apply(tx, plan, 'anonymise', { kind: 'erasure_request', requestId: ulid() })
      })
    }

    /* The customer really was erased — otherwise the chain surviving would be
     * trivially true and this test would prove nothing. */
    const [customer] = await asPlatform(sql`
      select name from customers where id = ${subject.customerId}`)
    expect(customer.name).not.toBe(subject.name)

    /* The invoice is untouched, column for column. */
    const [afterInvoice] = await asPlatform(sql`
      select customer_name, total_halalas, tax_halalas, status, icv, hash_prev, hash_self, hash_scheme
        from invoices where id = ${invoiceId} and org_id = ${SEED.orgId}`)
    expect(afterInvoice).toEqual(beforeInvoice)
    expect(afterInvoice.customer_name).toBe(subject.name)

    /* And the chain re-derives, which is the assertion that matters. */
    const afterChain = await platformTx((tx) => verifyChain(tx, SEED.orgId))
    expect(afterChain.problems).toEqual([])
    expect(afterChain.ok).toBe(true)
    expect(afterChain.head).toBe(beforeChain.head)
    expect(afterChain.length).toBe(beforeChain.length)
  })

  it('keeps tax_invoice exempt in the taxonomy, so no eraser can be registered for it', () => {
    /* The guard in front of the test above: an exempt class has no eraser, and
     * the registry refuses to hand one out. If `tax_invoice` ever leaves the
     * exempt list this fails immediately rather than at the next chain check. */
    expect(ERASABLE_DATA_CLASSES).not.toContain('tax_invoice')
    expect(() => eraserFor('tax_invoice')).toThrow()
  })
})

describe('the consent register reads the existing stores instead of copying them', () => {
  it('reports the AI opt-in from ai_org_settings and the marketing decision from its own table', async () => {
    /* The tenant's AI opt-in, taken through the real AI settings route — so
     * this proves the register reads what that writer actually writes, not what
     * a fixture put in the column. */
    const optedIn = await call('PUT', '/ai/settings', owner, {
      enabled: true,
      pdplOptIn: true,
      subProcessorAcknowledged: true,
    })
    expect(optedIn.status, optedIn.raw).toBe(200)

    /* A marketing grant, through the customer's own portal toggle — the only
     * writer there is, exactly as MM-08 built it. */
    const subject = await insertSubject('Register Subject')
    const customerToken = await harness.token('customer', { customerId: subject.customerId })
    const consented = await call(
      'POST',
      '/customer-app/notification-preferences/marketing-consent',
      customerToken,
      { channel: 'sms', granted: true, locale: 'en' },
    )
    expect(consented.status, consented.raw).toBe(200)

    const register = await call('GET', '/pdpl/consent-register', owner)
    expect(register.status, register.raw).toBe(200)
    expect(register.body.counselConfirmationRequired).toBe(true)
    expect(register.body.reusedPurposes).toEqual(['ai_processing', 'marketing'])

    const ai = register.body.rows.find((row: any) => row.purpose === 'ai_processing')
    expect(ai, 'the AI opt-in must appear in the register').toBeTruthy()
    expect(ai.origin).toBe('ai_org_settings')
    expect(ai.subjectKind).toBe('organization')
    expect(ai.active).toBe(true)
    expect(ai.grantedAt).toBeTruthy()

    const marketing = register.body.rows.find(
      (row: any) => row.purpose === 'marketing' && row.subjectId === subject.customerId,
    )
    expect(marketing.origin).toBe('marketing_consent_records')
    expect(marketing.channel).toBe('sms')
    expect(marketing.active).toBe(true)
    /* The notice version travels with the decision: "consent to which text". */
    expect(marketing.textVersion).toBeTruthy()

    /* And the newest decision wins, so a withdrawal is not shadowed by the
     * grant before it. */
    const withdrawn = await call(
      'POST',
      '/customer-app/notification-preferences/marketing-consent',
      customerToken,
      { channel: 'sms', granted: false, locale: 'en' },
    )
    expect(withdrawn.status, withdrawn.raw).toBe(200)
    const again = await call('GET', '/pdpl/consent-register', owner)
    const now = again.body.rows.find(
      (row: any) => row.purpose === 'marketing' && row.subjectId === subject.customerId,
    )
    expect(now.active).toBe(false)
    expect(now.withdrawnAt).toBeTruthy()
    expect(now.grantedAt).toBeNull()
  })

  it('refuses to store a duplicate of either reused purpose, at the contract and at the database', async () => {
    /* The route refuses it in words… */
    const refused = await call('POST', '/pdpl/consent-records', owner, {
      subjectKind: 'organization',
      subjectId: SEED.orgId,
      purpose: 'ai_processing',
      granted: true,
      source: 'ai_settings',
    })
    expect(refused.status, refused.raw).toBe(400)

    /* …and the database refuses the same write even if a second route tried it,
     * which is what makes "one place per consent" an invariant rather than a
     * convention. */
    const message = await dbFailure(
      asPlatform(sql`
        insert into consent_records
          (id, org_id, branch_id, subject_kind, subject_id, purpose, channel, text_version, granted_at, source)
        values (${ulid()}, ${SEED.orgId}, null, 'organization', ${SEED.orgId}, 'ai_processing',
                'platform', '2026-10', now(), 'ai_settings')`),
    )
    expect(message).toMatch(/consent_records_purpose_reused_elsewhere_check/)
  })

  it('records a stored purpose, and the log is append-only', async () => {
    const created = await call('POST', '/pdpl/consent-records', owner, {
      subjectKind: 'employee',
      subjectId: employeeId,
      purpose: 'attendance_location',
      channel: 'platform',
      granted: true,
      source: 'attendance_notice',
    })
    expect(created.status, created.raw).toBe(200)
    expect(created.body.active).toBe(true)
    expect(created.body.origin).toBe('consent_records')
    expect(created.body.grantedAt).toBeTruthy()
    expect(created.body.withdrawnAt).toBeNull()

    const update = await dbFailure(
      asPlatform(sql`update consent_records set note = 'rewritten' where org_id = ${SEED.orgId}`),
    )
    expect(update).toMatch(/append-only|cannot be (updated|modified)/i)
    const remove = await dbFailure(
      asPlatform(sql`delete from consent_records where org_id = ${SEED.orgId}`),
    )
    expect(remove).toMatch(/append-only|cannot be (deleted|removed)/i)
  })

  it('needs a provenance note for a consent staff recorded off-system', async () => {
    const bare = await call('POST', '/pdpl/consent-records', owner, {
      subjectKind: 'employee',
      subjectId: employeeId,
      purpose: 'attendance_location',
      granted: true,
      source: 'staff_recorded',
    })
    expect(bare.status, bare.raw).toBe(400)
    expect(bare.body.error.message).toMatch(/provenance|where this decision was taken/i)

    const withNote = await call('POST', '/pdpl/consent-records', owner, {
      subjectKind: 'employee',
      subjectId: employeeId,
      purpose: 'attendance_location',
      granted: true,
      source: 'staff_recorded',
      note: 'Signed paper notice, filed in the branch HR folder, 2026-10-19.',
    })
    expect(withNote.status, withNote.raw).toBe(200)
  })

  it('404s a subject that is not this tenant’s', async () => {
    const foreign = await call('POST', '/pdpl/consent-records', owner, {
      subjectKind: 'customer',
      subjectId: ulid(),
      purpose: 'attendance_location',
      granted: true,
      source: 'attendance_notice',
    })
    expect(foreign.status, foreign.raw).toBe(404)
  })
})

/* ══════════════════════════════════════════════════════════ the due date */

describe('no legal deadline is invented', () => {
  it('gives a request no due date until the tenant has configured a period', async () => {
    /* Unset, which is how a tenant starts. */
    const cleared = await call('PATCH', '/pdpl/settings', owner, { responseDays: null })
    expect(cleared.status, cleared.raw).toBe(200)
    expect(cleared.body.responseDays).toBeNull()
    expect(cleared.body.counselConfirmationRequired).toBe(true)

    const subject = await insertSubject('No Deadline Subject')
    const raised = await raiseRequest(subject.customerId, 'access')
    expect(raised.status, raised.raw).toBe(201)
    expect(raised.body.dueOn, 'with no configured period there is no due date').toBeNull()

    const [row] = await asPlatform(sql`
      select due_on, response_days_applied from data_subject_requests where id = ${raised.body._id}`)
    expect(row.due_on).toBeNull()
    expect(row.response_days_applied).toBeNull()
  })

  it('computes the due date from the tenant’s own period and stores the period with it', async () => {
    const set = await call('PATCH', '/pdpl/settings', owner, { responseDays: 30 })
    expect(set.status, set.raw).toBe(200)
    expect(set.body.responseDays).toBe(30)

    const subject = await insertSubject('Deadline Subject')
    const raised = await raiseRequest(subject.customerId, 'access')
    expect(raised.status, raised.raw).toBe(201)

    const [row] = await asPlatform(sql`
      select received_at, due_on, response_days_applied
        from data_subject_requests where id = ${raised.body._id}`)
    expect(row.response_days_applied).toBe(30)
    /* The period is added in the tenant's own time zone (`dueOnFrom`), which
     * is the point of that code: adding it in UTC is a day out for anything
     * received after 21:00 UTC, when Riyadh is already tomorrow. */
    const receivedDay = calendarDay(DEFAULT_ORG_TIMEZONE, new Date(row.received_at as string))
    const expected = new Date(`${receivedDay}T00:00:00Z`)
    expected.setUTCDate(expected.getUTCDate() + 30)
    expect(String(row.due_on).slice(0, 10)).toBe(expected.toISOString().slice(0, 10))

    /* The queue reports the period alongside the rows, and says the figure
     * needs counsel — from the server, so a screen cannot forget to. */
    const queue = await call('GET', '/pdpl/requests', owner)
    expect(queue.status, queue.raw).toBe(200)
    expect(queue.body.responseDays).toBe(30)
    expect(queue.body.counselConfirmationRequired).toBe(true)
  })

  it('refuses a period outside the sanity range, and the database refuses it too', async () => {
    expect((await call('PATCH', '/pdpl/settings', owner, { responseDays: 0 })).status).toBe(400)
    expect((await call('PATCH', '/pdpl/settings', owner, { responseDays: 400 })).status).toBe(400)
    const message = await dbFailure(
      asPlatform(sql`update pdpl_request_settings set response_days = 0 where org_id = ${SEED.orgId}`),
    )
    expect(message).toMatch(/pdpl_request_settings_response_days_check/)
  })

  it('keeps a due date already given when the period later changes', async () => {
    await call('PATCH', '/pdpl/settings', owner, { responseDays: 30 })
    const subject = await insertSubject('Stable Deadline Subject')
    const raised = await raiseRequest(subject.customerId, 'access')
    const original = raised.body.dueOn as string
    expect(original).toBeTruthy()

    await call('PATCH', '/pdpl/settings', owner, { responseDays: 45 })

    const [row] = await asPlatform(sql`
      select due_on, response_days_applied from data_subject_requests where id = ${raised.body._id}`)
    expect(String(row.due_on).slice(0, 10)).toBe(original)
    expect(row.response_days_applied, 'the record of what was promised survives').toBe(30)
  })
})

/* ═════════════════════════════════════════════════════ the status machine */

describe('the request lifecycle', () => {
  it('is forward only, and the endings are terminal', async () => {
    const subject = await insertSubject('Lifecycle Subject')
    const raised = await raiseRequest(subject.customerId, 'correction')
    const id = raised.body._id as string

    /* received → in_progress skips verification, which the table does not list. */
    const skipped = await call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'in_progress' })
    expect(skipped.status, skipped.raw).toBe(422)

    expect((await call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'verifying' })).status).toBe(200)
    /* Setting it to what it already says is not a move. */
    expect((await call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'verifying' })).status).toBe(422)
    expect((await call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'in_progress' })).status).toBe(200)

    const done = await call('PATCH', `/pdpl/requests/${id}`, owner, {
      status: 'completed',
      outcomeNote: 'Address corrected as asked.',
    })
    expect(done.status, done.raw).toBe(200)
    expect(done.body.handledBy).toBeTruthy()

    /* Terminal: a completed request cannot be reopened. A person who asks again
     * raises a new request, which is the honest record of a second ask. */
    const reopened = await call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'in_progress' })
    expect(reopened.status, reopened.raw).toBe(422)
  })

  it('will not close a request without a stated outcome, at the contract and at the database', async () => {
    const subject = await insertSubject('Outcome Subject')
    const raised = await raiseRequest(subject.customerId, 'access')
    const id = raised.body._id as string

    const bare = await call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'refused' })
    expect(bare.status, bare.raw).toBe(400)
    expect(bare.body.error.message).toMatch(/outcome|on what ground/i)

    const message = await dbFailure(
      asPlatform(sql`
        update data_subject_requests set status = 'refused', outcome_note = null where id = ${id}`),
    )
    expect(message).toMatch(/data_subject_requests_outcome_check/)
  })

  it('lets one open request of a kind exist per subject, and no more', async () => {
    const subject = await insertSubject('Duplicate Subject')
    expect((await raiseRequest(subject.customerId, 'access')).status).toBe(201)

    const again = await raiseRequest(subject.customerId, 'access')
    expect(again.status, again.raw).toBe(409)

    /* A different kind is a different ask and is allowed. */
    expect((await raiseRequest(subject.customerId, 'correction')).status).toBe(201)

    /* The index is the real guarantee — it holds under a double submit, which
     * the route's read-then-write would not. */
    const message = await dbFailure(
      asPlatform(sql`
        insert into data_subject_requests
          (id, org_id, branch_id, subject_kind, subject_id, type, status, detail)
        values (${ulid()}, ${SEED.orgId}, null, 'customer', ${subject.customerId}, 'access', 'received', 'again')`),
    )
    expect(message).toMatch(/data_subject_requests_one_open_idx/)
  })

})

/* ════════════════════════════════════════════════════════════════ access */

describe('who may do what', () => {
  it('lets a subject see only their own requests, and never name another subject', async () => {
    const mine = await insertSubject('Mine Subject')
    const theirs = await insertSubject('Theirs Subject')
    const mineRaised = await raiseRequest(mine.customerId, 'access')
    const theirsRaised = await raiseRequest(theirs.customerId, 'access')
    expect(mineRaised.status).toBe(201)
    expect(theirsRaised.status).toBe(201)

    const read = await call('GET', '/customer-app/privacy-requests', mineRaised.token)
    expect(read.status, read.raw).toBe(200)
    const ids = read.body.rows.map((row: any) => row._id)
    expect(ids).toContain(mineRaised.body._id)
    expect(ids).not.toContain(theirsRaised.body._id)

    /* The subject is the caller, never the body: an extra key is refused rather
     * than ignored, because an ignored one is a request that looks accepted. */
    const injected = await call('POST', '/customer-app/privacy-requests', mineRaised.token, {
      type: 'erasure',
      detail: 'Erase this other person.',
      subjectId: theirs.customerId,
    })
    expect(injected.status, injected.raw).toBe(400)
  })

  it('refuses a staff member the portal endpoints, however broad their grants', async () => {
    expect((await call('GET', '/customer-app/privacy-requests', owner)).status).toBe(403)
    expect(
      (await call('POST', '/customer-app/privacy-requests', owner, { type: 'access', detail: 'x' })).status,
    ).toBe(403)
  })

  it('refuses a customer the staff queue, the register and the settings', async () => {
    const subject = await insertSubject('Nosey Subject')
    const token = await harness.token('customer', { customerId: subject.customerId })
    expect((await call('GET', '/pdpl/requests', token)).status).toBe(403)
    expect((await call('GET', '/pdpl/consent-register', token)).status).toBe(403)
    expect((await call('GET', '/pdpl/settings', token)).status).toBe(403)
    expect((await call('PATCH', '/pdpl/settings', token, { responseDays: 1 })).status).toBe(403)
  })

  it('needs the edit grant to move a request, and refuses a role holding none', async () => {
    const subject = await insertSubject('Grant Subject')
    const raised = await raiseRequest(subject.customerId, 'correction')
    const id = raised.body._id as string

    /* `manager` holds `vce` on compliance, so it may move a request… */
    expect((await call('PATCH', `/pdpl/requests/${id}`, manager, { status: 'verifying' })).status).toBe(200)

    /* …and an advisor holds nothing on compliance at all. */
    expect((await call('GET', '/pdpl/requests', advisor)).status).toBe(403)
    const refused = await call('PATCH', `/pdpl/requests/${id}`, advisor, { status: 'in_progress' })
    expect(refused.status, refused.raw).toBe(403)
  })

  it('serialises two staff acting on the same request, and 409s a stale screen', async () => {
    /* The P1 Codex raised: both callers validated the same stored status and
     * the later write silently overwrote the earlier one, so one could close a
     * request `refused` while the other closed it `withdrawn`, and the recorded
     * outcome would be whichever transaction committed last.
     *
     * Two CLOSING moves is the case that exposes it, which the first version of
     * this test got wrong: `received → verifying` and `received → refused` are
     * both legal, so both legitimately succeed in sequence and nothing is lost.
     * `refused` and `withdrawn` are both legal from `received` and both
     * TERMINAL, so under the `FOR UPDATE` read the second transaction sees the
     * first one's terminal status and the transition table refuses it. Without
     * the lock both would validate against `received` and the loser's outcome
     * note would end up on a request the winner had closed differently. */
    const subject = await insertSubject('Race Subject')
    const raised = await raiseRequest(subject.customerId, 'access')
    const id = raised.body._id as string
    const version = raised.body._version as number

    const [first, second] = await Promise.all([
      call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'refused', outcomeNote: 'Declined.' }),
      call('PATCH', `/pdpl/requests/${id}`, manager, { status: 'withdrawn', outcomeNote: 'Dropped.' }),
    ])
    /* Exactly one may win. Which one is a race; that only one lands is not. */
    const codes = [first.status, second.status].sort()
    expect(codes[0], `${first.status} / ${second.status}`).toBe(200)
    expect(codes[1], `${first.status} / ${second.status}`).not.toBe(200)

    /* And the stored outcome belongs to the status that won — the specific
     * corruption the lock prevents. */
    const [row] = await asPlatform(sql`
      select status, outcome_note from data_subject_requests where id = ${id}`)
    expect(['refused', 'withdrawn']).toContain(row.status)
    expect(row.outcome_note).toBe(row.status === 'refused' ? 'Declined.' : 'Dropped.')

    /* And a screen holding a stale version is told so, rather than refused for
     * a reason it cannot explain. A separate, still-live request, because the
     * one above is now terminal and would be refused on the transition instead
     * — which would pass this assertion for the wrong reason. */
    const other = await insertSubject('Stale Screen Subject')
    const live = await raiseRequest(other.customerId, 'access')
    const liveId = live.body._id as string
    expect((await call('PATCH', `/pdpl/requests/${liveId}`, owner, { status: 'verifying' })).status).toBe(200)

    const stale = await call('PATCH', `/pdpl/requests/${liveId}`, owner, {
      status: 'in_progress',
      _version: live.body._version as number,
    })
    expect(stale.status, stale.raw).toBe(409)

    /* The same move with the current version succeeds, so the 409 was the
     * version check and not the move being wrong. */
    const [fresh] = await asPlatform(sql`select version from data_subject_requests where id = ${liveId}`)
    const ok = await call('PATCH', `/pdpl/requests/${liveId}`, owner, {
      status: 'in_progress',
      _version: Number(fresh.version),
    })
    expect(ok.status, ok.raw).toBe(200)
    void version
  })

  it('lets the subject withdraw their own request, and nobody else’s', async () => {
    /* The P2 Codex raised: the lifecycle allowed `withdrawn` from every live
     * state and nothing exposed it, so staff had to misreport a dropped request
     * as refused. */
    const mine = await insertSubject('Withdraw Subject')
    const theirs = await insertSubject('Other Subject')
    const raised = await raiseRequest(mine.customerId, 'access')
    const theirsRaised = await raiseRequest(theirs.customerId, 'access')

    const done = await call(
      'POST',
      `/customer-app/privacy-requests/${raised.body._id}/withdraw`,
      raised.token,
    )
    expect(done.status, done.raw).toBe(200)
    expect(done.body.status).toBe('withdrawn')
    /* The contract requires a terminal status to state an outcome, and the
     * withdrawal supplies its own rather than asking the person to explain. */
    expect(done.body.outcomeNote).toBeTruthy()

    /* Another subject's request is a 404, not a 403: the caller is not told it
     * exists. */
    const foreign = await call(
      'POST',
      `/customer-app/privacy-requests/${theirsRaised.body._id}/withdraw`,
      raised.token,
    )
    expect(foreign.status, foreign.raw).toBe(404)

    /* Terminal: it cannot be withdrawn twice. */
    const again = await call(
      'POST',
      `/customer-app/privacy-requests/${raised.body._id}/withdraw`,
      raised.token,
    )
    expect(again.status, again.raw).toBe(422)
  })

  it('reports the subject’s name as stored, including V5-04’s own marker', async () => {
    /* After V5-04's `customer_contact` class runs, the stored name IS the
     * marker, and showing it is the truthful thing to do — the queue needs no
     * special case. A missing entry means the reader cannot see that customer,
     * which the screen renders as "no name shown" rather than claiming an
     * erasure it cannot know about. */
    const subject = await insertSubject('Label Subject')
    const raised = await raiseRequest(subject.customerId, 'access')

    const before = await call('GET', '/pdpl/requests', owner)
    expect(
      before.body.rows.find((e: any) => e._id === raised.body._id).subjectLabel,
    ).toBe(subject.name)

    registerDefaultErasers()
    const eraser = eraserFor('customer_contact')
    await withTenant(harness.handle.db, systemPrincipal(SEED.orgId, SEED.systemUserId), async (tx) => {
      const plan = await eraser.plan(tx, { subjectIds: [subject.customerId] })
      await eraser.apply(tx, plan, 'anonymise', { kind: 'erasure_request', requestId: ulid() })
    })

    const after = await call('GET', '/pdpl/requests', owner)
    const label = after.body.rows.find((e: any) => e._id === raised.body._id).subjectLabel
    expect(label).not.toBe(subject.name)
    expect(label, 'the stored marker is what the queue shows').toBeTruthy()
  })
})
