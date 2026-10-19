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
import { ERASED_PERSONAL_FIELD, erasedPhoneToken } from '@salis/contract'
import { ANONYMISED_TABLES, RETAINED_TABLES } from '../src/pdpl/anonymise'
import { verifyChain } from '../src/zatca/chain'
import { invalidatePermissionMatrix } from '../src/security/permission-matrix'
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
  type: 'access' | 'correction' | 'erasure',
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

describe('erasure anonymises the person and keeps the invoice', () => {
  it('leaves the issued invoice and the ZATCA chain untouched while every personal field goes', async () => {
    const subject = await insertSubject('Erasure Subject')
    const invoiceId = await issueInvoiceFor(subject.customerId, subject.name)

    /* The invoice as issued, and the chain as it stands. Both are read before
     * the erasure so the assertions afterwards compare against a real
     * before-state rather than against what this test hopes it was. */
    const [beforeInvoice] = await asPlatform(sql`
      select customer_name, total_halalas, tax_halalas, status, icv, hash_prev, hash_self, hash_scheme
        from invoices where id = ${invoiceId} and org_id = ${SEED.orgId}`)
    expect(beforeInvoice.status).toBe('unpaid')
    /* The fixture is only worth anything if the invoice really is chained. */
    expect(beforeInvoice.hash_self, 'the issued invoice must carry a chain hash').toBeTruthy()
    expect(Number(beforeInvoice.icv), 'the issued invoice must carry an ICV').toBeGreaterThan(0)

    const beforeChain = await platformTx((tx) => verifyChain(tx, SEED.orgId))
    expect(beforeChain.problems).toEqual([])
    expect(beforeChain.ok).toBe(true)

    /* The request, raised by the subject and carried out by the owner. */
    const raised = await raiseRequest(subject.customerId, 'erasure')
    expect(raised.status, raised.raw).toBe(201)
    const requestId = raised.body._id as string

    for (const status of ['verifying', 'in_progress'] as const) {
      const moved = await call('PATCH', `/pdpl/requests/${requestId}`, owner, { status })
      expect(moved.status, moved.raw).toBe(200)
    }
    const completed = await call('PATCH', `/pdpl/requests/${requestId}`, owner, {
      status: 'completed',
      outcomeNote: 'Personal fields anonymised; statutory invoice records retained.',
    })
    expect(completed.status, completed.raw).toBe(200)

    /* ─── the invoice: every column byte-for-byte what it was ─── */
    const [afterInvoice] = await asPlatform(sql`
      select customer_name, total_halalas, tax_halalas, status, icv, hash_prev, hash_self, hash_scheme
        from invoices where id = ${invoiceId} and org_id = ${SEED.orgId}`)
    expect(afterInvoice).toEqual(beforeInvoice)
    expect(afterInvoice.customer_name).toBe(subject.name)

    /* ─── the chain: verified again from the rows, not merely re-read ───
     *
     * This is the assertion the whole design turns on. `v1Hash` recomputes the
     * hash from `customer_name`, so had the anonymiser touched the invoice this
     * would report a break here and at every document after it. */
    const afterChain = await platformTx((tx) => verifyChain(tx, SEED.orgId))
    expect(afterChain.problems).toEqual([])
    expect(afterChain.ok).toBe(true)
    expect(afterChain.head).toBe(beforeChain.head)
    expect(afterChain.length).toBe(beforeChain.length)

    /* ─── the person: gone, column by column ─── */
    const [customer] = await asPlatform(sql`
      select name, phone, email, notes, anonymised_at, vehicle_count, total_spent_halalas
        from customers where id = ${subject.customerId} and org_id = ${SEED.orgId}`)
    expect(customer, 'the customer row is kept — the invoice references it').toBeTruthy()
    expect(customer.name).toBe(ERASED_PERSONAL_FIELD)
    expect(customer.phone).toBe(erasedPhoneToken(subject.customerId))
    expect(customer.phone).not.toContain(subject.phone)
    expect(customer.email).toBeNull()
    expect(customer.notes).toBeNull()
    expect(customer.anonymised_at).toBeTruthy()

    const [user] = await asPlatform(sql`
      select name, name_ar, email, password_hash from users where id = ${subject.userId}`)
    expect(user.name).toBe(ERASED_PERSONAL_FIELD)
    expect(user.name_ar).toBeNull()
    expect(user.email).toBe(`erased+${subject.userId}@invalid`)
    /* No credential: `verifyPassword` returns false for a null hash, so the
     * erased account cannot be signed in to by password at all. */
    expect(user.password_hash).toBeNull()

    const [vehicle] = await asPlatform(sql`
      select owner_name, plate, vin from vehicles where id = ${subject.vehicleId}`)
    expect(vehicle.owner_name).toBeNull()
    /* Plate and VIN identify the car the retained invoice is about — a
     * deliberate exception, named in RETAINED_TABLES and in the plan. */
    expect(vehicle.plate).toBeTruthy()
    expect(vehicle.vin).toBeTruthy()

    const [jobCard] = await asPlatform(sql`
      select customer_name, status from job_cards where id = ${subject.jobCardId}`)
    expect(jobCard.customer_name).toBe(ERASED_PERSONAL_FIELD)
    /* The work itself is the workshop's own record and is not erased. */
    expect(jobCard.status).toBe('received')

    /* ─── nothing of the person's name is left anywhere it was written ─── */
    const leftovers = await asPlatform(sql`
      select 'customers' as t from customers where org_id = ${SEED.orgId} and name = ${subject.name}
      union all select 'users' from users where org_id = ${SEED.orgId} and name = ${subject.name}
      union all select 'vehicles' from vehicles where org_id = ${SEED.orgId} and owner_name = ${subject.name}
      union all select 'job_cards' from job_cards where org_id = ${SEED.orgId} and customer_name = ${subject.name}`)
    expect(leftovers).toEqual([])

    /* The one place the name remains, and it is the point of the exercise. */
    const retainedNames = await asPlatform(sql`
      select id from invoices where org_id = ${SEED.orgId} and customer_name = ${subject.name}`)
    expect(retainedNames).toHaveLength(1)
  })

  it('stores a table-by-table report naming what changed and what was deliberately kept', async () => {
    const subject = await insertSubject('Report Subject')
    await issueInvoiceFor(subject.customerId, subject.name)

    const raised = await raiseRequest(subject.customerId, 'erasure')
    const requestId = raised.body._id as string
    await call('PATCH', `/pdpl/requests/${requestId}`, owner, { status: 'verifying' })
    await call('PATCH', `/pdpl/requests/${requestId}`, owner, { status: 'in_progress' })
    const completed = await call('PATCH', `/pdpl/requests/${requestId}`, owner, {
      status: 'completed',
      outcomeNote: 'Done.',
    })
    expect(completed.status, completed.raw).toBe(200)

    const report = completed.body.erasureReport
    expect(report.subjectKind).toBe('customer')
    expect(report.subjectId).toBe(subject.customerId)

    /* The report covers every table the anonymiser knows about, so a table
     * added to the code without being added to the report cannot slip past. */
    expect(report.anonymised.map((entry: { table: string }) => entry.table)).toEqual(
      ANONYMISED_TABLES.map((entry) => entry.table),
    )
    /* And the exceptions travel with it — an erasure whose exceptions are not
     * stated is not one anybody can rely on. */
    expect(report.retained.map((entry: { table: string }) => entry.table)).toEqual(
      RETAINED_TABLES.map((entry) => entry.table),
    )
    expect(report.retained.every((entry: { reason: string }) => entry.reason.length > 0)).toBe(true)

    /* The rows it says it changed are the rows the fixture gave it. */
    const changed = new Map<string, number>(
      report.anonymised.map((entry: { table: string; rows: number }) => [entry.table, entry.rows]),
    )
    expect(changed.get('customers')).toBe(1)
    expect(changed.get('users')).toBe(1)
    expect(changed.get('vehicles')).toBe(1)
    expect(changed.get('job_cards')).toBe(1)

    /* Every table named in the retained list must name the invoice problem
     * somewhere, because that is the reason the whole design exists. */
    const invoiceReason = report.retained.find((entry: { table: string }) => entry.table === 'invoices')
    expect(invoiceReason.reason).toMatch(/hash/i)
  })

  it('is idempotent: a second erasure for the same customer changes nothing', async () => {
    const subject = await insertSubject('Twice Subject')

    const first = await raiseRequest(subject.customerId, 'erasure')
    const firstId = first.body._id as string
    await call('PATCH', `/pdpl/requests/${firstId}`, owner, { status: 'verifying' })
    await call('PATCH', `/pdpl/requests/${firstId}`, owner, { status: 'in_progress' })
    const firstDone = await call('PATCH', `/pdpl/requests/${firstId}`, owner, {
      status: 'completed',
      outcomeNote: 'First.',
    })
    expect(firstDone.status, firstDone.raw).toBe(200)
    const [afterFirst] = await asPlatform(sql`
      select name, phone, anonymised_at from customers where id = ${subject.customerId}`)

    /* The first request is closed, so the partial unique index lets a genuine
     * second ask through — and the second erasure finds the work done. */
    const second = await raiseRequest(subject.customerId, 'erasure')
    expect(second.status, second.raw).toBe(201)
    const secondId = second.body._id as string
    await call('PATCH', `/pdpl/requests/${secondId}`, owner, { status: 'verifying' })
    await call('PATCH', `/pdpl/requests/${secondId}`, owner, { status: 'in_progress' })
    const secondDone = await call('PATCH', `/pdpl/requests/${secondId}`, owner, {
      status: 'completed',
      outcomeNote: 'Second — already erased.',
    })
    expect(secondDone.status, secondDone.raw).toBe(200)

    /* Every count is zero, which is the truthful answer to "what did this run
     * change", and the row — `anonymised_at` included — is untouched. */
    expect(
      secondDone.body.erasureReport.anonymised.every((entry: { rows: number }) => entry.rows === 0),
    ).toBe(true)
    const [afterSecond] = await asPlatform(sql`
      select name, phone, anonymised_at from customers where id = ${subject.customerId}`)
    expect(afterSecond).toEqual(afterFirst)
  })

  it('refuses to claim an employee erasure it has not written', async () => {
    const id = ulid()
    await asPlatform(sql`
      insert into data_subject_requests
        (id, org_id, branch_id, subject_kind, subject_id, type, status, detail)
      values (${id}, ${SEED.orgId}, null, 'employee', ${employeeId}, 'erasure', 'in_progress',
              ${'Remove my staff record.'})`)

    const attempt = await call('PATCH', `/pdpl/requests/${id}`, owner, {
      status: 'completed',
      outcomeNote: 'Tried to complete automatically.',
    })
    expect(attempt.status, attempt.raw).toBe(422)
    expect(attempt.body.error.message).toMatch(/by hand/i)

    const [row] = await asPlatform(sql`select status from data_subject_requests where id = ${id}`)
    expect(row.status, 'a refusal must not have moved the request').toBe('in_progress')
  })
})

/* ═══════════════════════════════════════════════════ the consent register */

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
    const expected = new Date(new Date(row.received_at).getTime())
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

  it('refuses an erasure report on anything but a completed erasure', async () => {
    const subject = await insertSubject('Report Guard Subject')
    const raised = await raiseRequest(subject.customerId, 'access')
    const message = await dbFailure(
      asPlatform(sql`
        update data_subject_requests set erasure_report = '{"faked": true}'::jsonb
         where id = ${raised.body._id}`),
    )
    expect(message).toMatch(/data_subject_requests_erasure_report_check/)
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

  it('needs the destructive grant to carry out an erasure, and the edit grant for every other move', async () => {
    const subject = await insertSubject('Grant Subject')
    const raised = await raiseRequest(subject.customerId, 'erasure')
    const id = raised.body._id as string

    /* `manager` holds `vce` on compliance: it may move a request… */
    expect((await call('PATCH', `/pdpl/requests/${id}`, manager, { status: 'verifying' })).status).toBe(200)
    expect((await call('PATCH', `/pdpl/requests/${id}`, manager, { status: 'in_progress' })).status).toBe(200)
    /* …and may not carry out the one move that destroys data. */
    const refused = await call('PATCH', `/pdpl/requests/${id}`, manager, {
      status: 'completed',
      outcomeNote: 'Attempted without the destructive grant.',
    })
    expect(refused.status, refused.raw).toBe(403)

    /* An advisor holds nothing on compliance at all. */
    expect((await call('GET', '/pdpl/requests', advisor)).status).toBe(403)

    /* The owner holds `d` and can. */
    const done = await call('PATCH', `/pdpl/requests/${id}`, owner, {
      status: 'completed',
      outcomeNote: 'Carried out.',
    })
    expect(done.status, done.raw).toBe(200)

    const [customer] = await asPlatform(sql`
      select anonymised_at from customers where id = ${subject.customerId}`)
    expect(customer.anonymised_at, 'the refused attempt must not have erased anything early').toBeTruthy()
  })

  it('refuses an erasure from a branch-narrowed account, which would anonymise only part of it', async () => {
    const subject = await insertSubject('Narrowed Subject')
    const raised = await raiseRequest(subject.customerId, 'erasure')
    const id = raised.body._id as string
    await call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'verifying' })
    await call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'in_progress' })

    /* The scenario the guard exists for, built the only way it can arise: no
     * shipped role holds both `compliance:d` and a narrowed scope (`owner` and
     * `test` hold `d`, and both are scope `all` — a branch on an owner's token
     * does not narrow their scope). But the RBAC matrix is tenant-editable, so
     * a tenant can grant `d` to `manager`, which is branch-scoped. Without the
     * guard that account would anonymise only the rows its branch can see and
     * report the erasure as complete. */
    await asPlatform(sql`
      insert into rbac_matrix (id, org_id, branch_id, module, role, actions, updated_by)
      values (${ulid()}, ${SEED.orgId}, null, 'compliance', 'manager', 'vcedax', ${SEED.systemUserId})`)
    /* The matrix is cached per org for the life of the process, so a row
     * inserted behind the route's back needs the same invalidation the matrix
     * editor performs after a save. */
    invalidatePermissionMatrix(SEED.orgId)
    const branchManager = await harness.token('manager')

    try {
      const refused = await call('PATCH', `/pdpl/requests/${id}`, branchManager, {
        status: 'completed',
        outcomeNote: 'Attempted from a single branch.',
      })
      expect(refused.status, refused.raw).toBe(403)
      expect(refused.body.error.message).toMatch(/whole organization/i)

      const [customer] = await asPlatform(sql`
        select anonymised_at, name from customers where id = ${subject.customerId}`)
      expect(customer.anonymised_at, 'nothing may have been erased').toBeNull()
      expect(customer.name).toBe(subject.name)

      /* And the grant really was the thing that passed: the same account can
       * still move the request, so the refusal above is the scope check and not
       * a missing permission. */
      const moved = await call('PATCH', `/pdpl/requests/${id}`, branchManager, {
        status: 'refused',
        outcomeNote: 'Closed without carrying it out.',
      })
      expect(moved.status, moved.raw).toBe(200)
    } finally {
      /* The override is tenant-wide state; leaving it behind would hand
       * `compliance:d` to `manager` for every test that runs after this one. */
      await asPlatform(
        sql`delete from rbac_matrix where org_id = ${SEED.orgId} and module = 'compliance' and role = 'manager'`,
      )
      invalidatePermissionMatrix(SEED.orgId)
    }
  })

  it('reports a subject with no readable name as no name, without claiming it was erased', async () => {
    const subject = await insertSubject('Label Subject')
    const raised = await raiseRequest(subject.customerId, 'erasure')
    const id = raised.body._id as string
    await call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'verifying' })
    await call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'in_progress' })
    await call('PATCH', `/pdpl/requests/${id}`, owner, { status: 'completed', outcomeNote: 'Done.' })

    const queue = await call('GET', '/pdpl/requests', owner)
    const row = queue.body.rows.find((entry: any) => entry._id === id)
    expect(row.subjectLabel, 'an erased subject has no name to show').toBeNull()
    /* The request's own type and status are what say an erasure happened — the
     * label does not, because a branch-narrowed reader sees the same null for a
     * subject they simply cannot read. */
    expect(row.type).toBe('erasure')
    expect(row.status).toBe('completed')
  })
})
