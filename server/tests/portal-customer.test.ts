/** The customer portal's own data (BLK-013 wave 2, pack AE):
 *  `/portal/customer/{profile,reminders,summary,reviews,messages}` and the
 *  service desk's side of the thread, `/crm/portal-messages`.
 *
 *  What this file is for is the *same-organization* neighbour. A different
 *  tenant is refused by `p_tenant` and was already covered by
 *  `isolation.test.ts`; passing that says nothing about whether Ahmed can read
 *  Fatima's messages, preferences or reviews in the same workshop. Each claim
 *  is made twice: at the HTTP boundary, and with a bare `select` under the
 *  customer's own principal that no route wrote — which is the proof that
 *  `r_self` (not a `WHERE` a route happened to add) is what narrows the rows.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { portalCustomerSummaryCounts } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { customers, jobCards, users, vehicles, appointments, invoices } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

const ahmed = { customerId: '', userId: '', vehicleId: '', finishedJobId: '', openJobId: '' }
const fatima = { customerId: '', userId: '', finishedJobId: '' }
/* A third customer of the same workshop, with a portal login and no invoice
 * at all — the customer the Payments screen must answer with real zeros. */
const nour = { customerId: ulid(), userId: ulid() }

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

async function customerIdNamed(name: string): Promise<string> {
  const [row] = await asPlatform((tx) =>
    tx.select({ id: customers.id }).from(customers)
      .where(and(eq(customers.orgId, SEED.orgId), eq(customers.name, name))).limit(1),
  )
  if (!row) throw new Error(`no seeded customer ${name}`)
  return row.id
}

/** A finished job for `customerId`, so it has something to review. */
async function finishedJob(customerId: string, customerName: string, code: string): Promise<string> {
  const id = ulid()
  await asPlatform((tx) =>
    tx.insert(jobCards).values({
      id,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code,
      customerId,
      customerName,
      vehicleLabel: 'Toyota Camry 2022',
      service: 'maintenance',
      status: 'completed',
      stage: 'delivery',
    }),
  )
  return id
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  ahmed.customerId = await customerIdNamed('Ahmed Al-Rashid')
  fatima.customerId = await customerIdNamed('Fatima Al-Zahrani')
  const [login] = await asPlatform((tx) =>
    tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1),
  )
  ahmed.userId = login!.id

  /* Fatima gets a portal login of her own: preferences are keyed by the
   * login, so a same-org neighbour needs a real `users` row. */
  fatima.userId = ulid()
  await asPlatform((tx) =>
    tx.insert(users).values({
      id: fatima.userId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      email: 'fatima.portal@example.sa',
      name: 'Fatima Al-Zahrani',
      role: 'customer',
      customerId: fatima.customerId,
    }),
  )
  await asPlatform((tx) =>
    tx.insert(customers).values({
      id: nour.customerId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      name: 'Nour Al-Qahtani',
      phone: '+966590000009',
      email: 'nour.portal@example.sa',
    }),
  )
  await asPlatform((tx) =>
    tx.insert(users).values({
      id: nour.userId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      email: 'nour.portal@example.sa',
      name: 'Nour Al-Qahtani',
      role: 'customer',
      customerId: nour.customerId,
    }),
  )

  const [vehicle] = await asPlatform((tx) =>
    tx.select({ id: vehicles.id }).from(vehicles).where(eq(vehicles.customerId, ahmed.customerId)).limit(1),
  )
  ahmed.vehicleId = vehicle!.id
  const [open] = await asPlatform((tx) =>
    tx.select({ id: jobCards.id }).from(jobCards)
      .where(and(eq(jobCards.customerId, ahmed.customerId), eq(jobCards.code, SEED.assignedJobCode))).limit(1),
  )
  ahmed.openJobId = open!.id
  ahmed.finishedJobId = await finishedJob(ahmed.customerId, 'Ahmed Al-Rashid', 'PORTAL-A1')
  fatima.finishedJobId = await finishedJob(fatima.customerId, 'Fatima Al-Zahrani', 'PORTAL-F1')
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST' | 'PATCH' | 'PUT', url: string, bearer: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const asAhmed = () => harness.token('customer', { customerId: ahmed.customerId, sub: ahmed.userId, name: 'Ahmed Al-Rashid' })
const asFatima = () => harness.token('customer', { customerId: fatima.customerId, sub: fatima.userId, name: 'Fatima Al-Zahrani' })
const asNour = () => harness.token('customer', { customerId: nour.customerId, sub: nour.userId, name: 'Nour Al-Qahtani' })
/** A customer of the neighbouring organization — claiming Ahmed's customer id,
 *  which is the strongest version of the cross-tenant attempt. */
const asNeighbour = () =>
  harness.token('customer', {
    customerId: ahmed.customerId,
    sub: ahmed.userId,
    orgId: SEED.otherOrgId,
    branchId: SEED.otherBranchId,
  })

function selfPrincipal(customerId: string, userId: string): Principal {
  return { userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'customer', scope: 'self', customerId }
}

describe('who may call the customer portal', () => {
  const paths = ['/portal/customer/profile', '/portal/customer/reminders', '/portal/customer/summary', '/portal/customer/reviews', '/portal/customer/messages']

  it('refuses staff who hold the portal module but are not a customer', async () => {
    /* manager and advisor hold `portalcustomer: v` to preview the screens;
     * under their branch scope "my own" would be the whole branch. */
    for (const role of ['owner', 'manager', 'advisor', 'frontdesk'] as const) {
      const bearer = await harness.token(role)
      for (const path of paths) expect((await call('GET', path, bearer)).statusCode, `${role} ${path}`).toBe(403)
    }
  })

  it('refuses staff-only roles and the other portals', async () => {
    for (const role of ['accountant', 'hr', 'technician', 'supplier', 'qc'] as const) {
      const bearer = await harness.token(role)
      for (const path of paths) expect((await call('GET', path, bearer)).statusCode, `${role} ${path}`).toBe(403)
    }
  })
})

describe('profile', () => {
  it('reads the caller’s own customer record', async () => {
    const mine = (await call('GET', '/portal/customer/profile', await asAhmed())).json() as { customer: { id: string; name: string } }
    const hers = (await call('GET', '/portal/customer/profile', await asFatima())).json() as { customer: { id: string; name: string } }
    expect(mine.customer.id).toBe(ahmed.customerId)
    expect(hers.customer.id).toBe(fatima.customerId)
  })

  it('writes the phone to the caller’s own record and the preferences to their own row', async () => {
    const response = await call('PATCH', '/portal/customer/profile', await asAhmed(), {
      phone: '+966 50 111 2233',
      preferredLanguage: 'ar',
      notifyWhatsapp: true,
    })
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as { customer: { phone: string }; prefs: { preferredLanguage: string; notifyWhatsapp: boolean } }
    expect(body.customer.phone).toBe('+966 50 111 2233')
    expect(body.prefs).toMatchObject({ preferredLanguage: 'ar', notifyWhatsapp: true })

    const [a] = await asPlatform((tx) => tx.select({ phone: customers.phone }).from(customers).where(eq(customers.id, ahmed.customerId)))
    const [f] = await asPlatform((tx) => tx.select({ phone: customers.phone }).from(customers).where(eq(customers.id, fatima.customerId)))
    expect(a!.phone).toBe('+966 50 111 2233')
    expect(f!.phone).not.toBe('+966 50 111 2233')

    /* Fatima's own profile carries no trace of Ahmed's preferences. */
    const hers = (await call('GET', '/portal/customer/profile', await asFatima())).json() as { prefs: { recorded: boolean } }
    expect(hers.prefs.recorded).toBe(false)
  })

  it('keeps the canonical phone (H4/B1, drizzle/0168) in step with a portal change', async () => {
    /* Regression: the portal PATCH wrote `phone` alone, so the unique index
     * went on reserving the OLD number and never protected the new one. */
    const response = await call('PATCH', '/portal/customer/profile', await asAhmed(), { phone: '055 222 3344' })
    expect(response.statusCode, response.body).toBe(200)
    const [row] = await asPlatform((tx) =>
      tx.select({ phone: customers.phone, normalized: customers.phoneNormalized })
        .from(customers).where(eq(customers.id, ahmed.customerId)),
    )
    expect(row!.phone).toBe('055 222 3344')
    expect(row!.normalized).toBe('+966552223344')
  })

  it('refuses a number another customer holds in a different spelling, the way the registry path does', async () => {
    await asPlatform((tx) =>
      tx.update(customers)
        .set({ phone: '0557778899', phoneNormalized: '+966557778899' })
        .where(eq(customers.id, fatima.customerId)),
    )
    /* Same number as Fatima's, spelled internationally. The refusal comes from
     * the 0168 unique index translated to the registry writer's bilingual 409
     * (a pre-check SELECT cannot see her row under Ahmed's `self` scope). */
    const response = await call('PATCH', '/portal/customer/profile', await asAhmed(), { phone: '+966 55 777 8899' })
    expect(response.statusCode, response.body).toBe(409)
    const body = response.json() as { error: { field?: string; messages?: { en: string; ar: string } } }
    expect(body.error.field).toBe('phone')
    expect(body.error.messages?.en).toBe('A customer with this phone number already exists.')
    expect(body.error.messages?.ar).toBe('يوجد عميل مسجّل بهذا رقم الجوال بالفعل.')
    /* The refused write left Ahmed's record as it was. */
    const [row] = await asPlatform((tx) =>
      tx.select({ phone: customers.phone }).from(customers).where(eq(customers.id, ahmed.customerId)),
    )
    expect(row!.phone).toBe('055 222 3344')
  })

  it('refuses a body that tries to name somebody else, and a nonsense phone', async () => {
    const bearer = await asAhmed()
    expect((await call('PATCH', '/portal/customer/profile', bearer, { customerId: fatima.customerId, phone: '0501234567' })).statusCode).toBe(400)
    expect((await call('PATCH', '/portal/customer/profile', bearer, { phone: 'call me' })).statusCode).toBe(400)
  })

  it('narrows the preference table by RLS alone, with no predicate naming anyone', async () => {
    const [count] = (await withTenant(harness.handle.db, selfPrincipal(fatima.customerId, fatima.userId), (tx) =>
      tx.execute(sql`select count(*)::int as n from portal_contact_prefs`),
    )) as unknown as { n: number }[]
    expect(count!.n).toBe(0)
    const [own] = (await withTenant(harness.handle.db, selfPrincipal(ahmed.customerId, ahmed.userId), (tx) =>
      tx.execute(sql`select count(*)::int as n from portal_contact_prefs`),
    )) as unknown as { n: number }[]
    expect(own!.n).toBe(1)
  })

  it('shows another organization’s customer nothing, even claiming Ahmed’s customer id', async () => {
    const body = (await call('GET', '/portal/customer/profile', await asNeighbour())).json() as { customer: unknown }
    expect(body.customer).toBeNull()
    expect((await call('PATCH', '/portal/customer/profile', await asNeighbour(), { phone: '0509999999' })).statusCode).toBe(403)
  })
})

describe('reviews', () => {
  let reviewId = ''

  it('lists the caller’s finished jobs as reviewable, not the neighbour’s', async () => {
    const body = (await call('GET', '/portal/customer/reviews', await asAhmed())).json() as { reviewable: Array<{ id: string }> }
    const ids = body.reviewable.map((j) => j.id)
    expect(ids).toContain(ahmed.finishedJobId)
    expect(ids).not.toContain(fatima.finishedJobId)
    expect(ids).not.toContain(ahmed.openJobId)
  })

  it('records a review against the caller’s own finished job, once', async () => {
    const created = await call('POST', '/portal/customer/reviews', await asAhmed(), {
      jobCardId: ahmed.finishedJobId,
      rating: 4,
      comment: 'Quick and tidy.',
    })
    expect(created.statusCode, created.body).toBe(201)
    reviewId = (created.json() as { id: string }).id

    const again = await call('POST', '/portal/customer/reviews', await asAhmed(), { jobCardId: ahmed.finishedJobId, rating: 5 })
    expect(again.statusCode).toBe(409)
  })

  /* Codex review: the one-review rule was a check-then-insert with nothing
   * under it, so simultaneous submissions all passed the check and each
   * inserted a review. `customer_feedback_portal_job_idx` (drizzle/0074)
   * makes the database the arbiter: exactly one wins, the rest are the same
   * 409 the sequential repeat gets — never a 500, never a second review. */
  it('keeps one review per job when the submissions race', async () => {
    const jobId = await finishedJob(ahmed.customerId, 'Ahmed Al-Rashid', 'PORTAL-A-RACE')
    const bearer = await asAhmed()
    const ratings = [5, 4, 3, 2]
    /* The window is forced open rather than hoped for: SHARE mode lets the
     * route's existence check read the table but queues every INSERT behind
     * this transaction. Once all four are queued — each having already found
     * no review — the lock is released and they insert together. */
    let pending: Promise<Array<Awaited<ReturnType<typeof call>>>> | undefined
    await admin.db.transaction(async (tx) => {
      await tx.execute(sql`lock table customer_feedback in share mode`)
      pending = Promise.all(ratings.map((rating) => call('POST', '/portal/customer/reviews', bearer, { jobCardId: jobId, rating })))
      for (let waited = 0; ; waited += 1) {
        const [queued] = (await tx.execute(sql`
          select count(*)::int as n from pg_locks l join pg_class c on c.oid = l.relation
           where c.relname = 'customer_feedback' and not l.granted`)) as unknown as { n: number }[]
        if (queued!.n >= ratings.length) break
        if (waited > 200) throw new Error(`only ${queued!.n} submissions reached the insert`)
        await new Promise((resolve) => setTimeout(resolve, 25))
      }
    })
    const responses = await pending!
    const statuses = responses.map((r) => r.statusCode).sort()
    expect(statuses, responses.map((r) => r.body).join('\n')).toEqual([201, 409, 409, 409])
    for (const loser of responses.filter((r) => r.statusCode === 409)) {
      expect((loser.json() as { error: { code: string; message: string } }).error).toMatchObject({
        code: 'conflict',
        message: 'Job PORTAL-A-RACE has already been reviewed.',
      })
    }
    const [stored] = (await asPlatform((tx) =>
      tx.execute(sql`select count(*)::int as n from customer_feedback where job_card_id = ${jobId} and deleted_at is null`),
    )) as unknown as { n: number }[]
    expect(stored!.n).toBe(1)
  })

  /* The constraint is the portal's rule, not a table-wide one: the staff
   * capture form (`CustomerFeedback.tsx`, through the generic
   * `POST /customer-feedback` writer) may record several ratings against one
   * job — a follow-up call, or its fallback to the first finished job — and
   * that keeps working. */
  it('leaves staff-captured feedback free to name the same job more than once', async () => {
    const jobId = await finishedJob(ahmed.customerId, 'Ahmed Al-Rashid', 'PORTAL-A-STAFF')
    const advisor = await harness.token('advisor')
    for (const rating of [5, 3]) {
      const created = await call('POST', '/customer-feedback', advisor, { rating, jobCardId: jobId, customerName: 'Ahmed Al-Rashid' })
      expect(created.statusCode, created.body).toBe(201)
    }
  })

  it('refuses a job still in the workshop', async () => {
    const response = await call('POST', '/portal/customer/reviews', await asAhmed(), { jobCardId: ahmed.openJobId, rating: 3 })
    expect(response.statusCode).toBe(422)
  })

  it('answers 404 — not 403 — when a customer reviews somebody else’s job', async () => {
    expect((await call('POST', '/portal/customer/reviews', await asFatima(), { jobCardId: ahmed.finishedJobId, rating: 1 })).statusCode).toBe(404)
    expect((await call('POST', '/portal/customer/reviews', await asNeighbour(), { jobCardId: ahmed.finishedJobId, rating: 1 })).statusCode).toBe(404)
  })

  it('shows the review to its author and to nobody else on the portal', async () => {
    const mine = (await call('GET', '/portal/customer/reviews', await asAhmed())).json() as { reviews: Array<{ id: string }> }
    const hers = (await call('GET', '/portal/customer/reviews', await asFatima())).json() as { reviews: Array<{ id: string }> }
    expect(mine.reviews.map((r) => r.id)).toContain(reviewId)
    expect(hers.reviews.map((r) => r.id)).not.toContain(reviewId)
  })

  describe('and its thread', () => {
    it('lets the customer write about their own review, and the neighbour cannot attach to it', async () => {
      const sent = await call('POST', '/portal/customer/messages', await asAhmed(), { body: 'Thanks for the quick turnaround.', feedbackId: reviewId })
      expect(sent.statusCode, sent.body).toBe(201)
      expect((sent.json() as { jobCardId: string }).jobCardId).toBe(ahmed.finishedJobId)

      expect((await call('POST', '/portal/customer/messages', await asFatima(), { body: 'hello', feedbackId: reviewId })).statusCode).toBe(404)
      expect((await call('POST', '/portal/customer/messages', await asFatima(), { body: 'hello', jobCardId: ahmed.finishedJobId })).statusCode).toBe(404)
      expect((await call('POST', '/portal/customer/messages', await asNeighbour(), { body: 'hello', feedbackId: reviewId })).statusCode).toBe(404)
    })

    it('lets the service desk reply (crm), and the reply lands in that customer’s thread only', async () => {
      const advisor = await harness.token('advisor', { name: 'Service Advisor' })
      const reply = await call('POST', '/crm/portal-messages', advisor, { body: 'Glad it went well — see you at the next service.', feedbackId: reviewId })
      expect(reply.statusCode, reply.body).toBe(201)

      const mine = (await call('GET', '/portal/customer/messages', await asAhmed())).json() as { messages: Array<{ authorKind: string; body: string }> }
      expect(mine.messages.map((m) => m.authorKind)).toEqual(['customer', 'staff'])
      const hers = (await call('GET', '/portal/customer/messages', await asFatima())).json() as { messages: unknown[] }
      expect(hers.messages).toHaveLength(0)
      const neighbour = (await call('GET', '/portal/customer/messages', await asNeighbour())).json() as { messages: unknown[] }
      expect(neighbour.messages).toHaveLength(0)
    })

    it('keeps the staff side behind crm', async () => {
      for (const role of ['technician', 'accountant', 'parts'] as const) {
        const bearer = await harness.token(role)
        expect((await call('GET', '/crm/portal-messages', bearer)).statusCode, role).toBe(403)
        expect((await call('POST', '/crm/portal-messages', bearer, { body: 'x', feedbackId: reviewId })).statusCode, role).toBe(403)
      }
      expect((await call('GET', '/crm/portal-messages', await asAhmed())).statusCode).toBe(403)
    })

    it('refuses a staff reply that names a customer the review does not belong to', async () => {
      const advisor = await harness.token('advisor')
      const response = await call('POST', '/crm/portal-messages', advisor, { body: 'x', feedbackId: reviewId, customerId: fatima.customerId })
      expect(response.statusCode).toBe(400)
    })

    it('narrows the thread table by RLS alone', async () => {
      const [hers] = (await withTenant(harness.handle.db, selfPrincipal(fatima.customerId, fatima.userId), (tx) =>
        tx.execute(sql`select count(*)::int as n from portal_messages`),
      )) as unknown as { n: number }[]
      const [his] = (await withTenant(harness.handle.db, selfPrincipal(ahmed.customerId, ahmed.userId), (tx) =>
        tx.execute(sql`select count(*)::int as n from portal_messages`),
      )) as unknown as { n: number }[]
      expect(hers!.n).toBe(0)
      expect(his!.n).toBe(2)
    })

    it('refuses, at the database, a customer row stamped with somebody else’s id', async () => {
      await expect(
        withTenant(harness.handle.db, selfPrincipal(fatima.customerId, fatima.userId), (tx) =>
          tx.execute(sql`insert into portal_messages (id, org_id, customer_id, author_kind, author_user_id, author_name, body)
                         values (${ulid()}, ${SEED.orgId}, ${ahmed.customerId}, 'customer', ${fatima.userId}, 'x', 'forged')`),
        ),
      ).rejects.toThrow()
    })
  })
})

describe('reminders', () => {
  it('says service-due dates are not configured until the organization sets D-050', async () => {
    const body = (await call('GET', '/portal/customer/reminders', await asAhmed())).json() as {
      intervalDays: number | null
      decision: string
      mileageTracked: boolean
      vehicles: Array<{ id: string; state: string; dueOn: string | null }>
    }
    expect(body.intervalDays).toBeNull()
    expect(body.decision).toBe('D-050')
    expect(body.mileageTracked).toBe(false)
    expect(body.vehicles.length).toBeGreaterThan(0)
    for (const vehicle of body.vehicles) {
      expect(vehicle.state).toBe('not_configured')
      expect(vehicle.dueOn).toBeNull()
    }
  })

  it('derives the due date from the last recorded service once configured', async () => {
    await asPlatform((tx) =>
      tx.update(vehicles).set({ lastServiceAt: new Date('2026-03-01T09:00:00Z') }).where(eq(vehicles.id, ahmed.vehicleId)),
    )
    const owner = await harness.token('owner')
    expect((await call('PUT', '/org-decisions/portal.serviceIntervalDays', owner, { value: 90 })).statusCode).toBe(200)

    const body = (await call('GET', '/portal/customer/reminders', await asAhmed())).json() as {
      intervalDays: number
      vehicles: Array<{ id: string; state: string; dueOn: string | null; lastServiceOn: string | null }>
    }
    expect(body.intervalDays).toBe(90)
    const car = body.vehicles.find((v) => v.id === ahmed.vehicleId)!
    expect(car.lastServiceOn).toBe('2026-03-01')
    expect(car.dueOn).toBe('2026-05-30')
    /* Every vehicle listed is Ahmed's own. */
    const theirs = (await call('GET', '/portal/customer/reminders', await asFatima())).json() as { vehicles: Array<{ id: string }> }
    expect(theirs.vehicles.map((v) => v.id)).not.toContain(ahmed.vehicleId)
  })

  it('lists the caller’s own upcoming appointments only', async () => {
    const id = ulid()
    await asPlatform((tx) =>
      tx.insert(appointments).values({
        id,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        scheduledDate: '2099-01-15',
        timeLabel: '10:00 AM',
        startMinute: 600,
        durationMins: 60,
        customerId: ahmed.customerId,
        customerName: 'Ahmed Al-Rashid',
        vehicleLabel: 'Toyota Camry',
        plate: 'ABC 1234',
        serviceLabel: 'Oil Change',
        bay: 'Bay 1',
        status: 'confirmed',
      }),
    )
    const mine = (await call('GET', '/portal/customer/reminders', await asAhmed())).json() as { appointments: Array<{ id: string }> }
    const hers = (await call('GET', '/portal/customer/reminders', await asFatima())).json() as { appointments: Array<{ id: string }> }
    expect(mine.appointments.map((a) => a.id)).toContain(id)
    expect(hers.appointments.map((a) => a.id)).not.toContain(id)
  })
})

describe('summary (Portal Dashboard)', () => {
  it('sums the caller’s own outstanding invoices on the server, in halalas', async () => {
    const expected = (await asPlatform((tx) =>
      tx.execute(sql`select coalesce(sum(total_halalas - paid_halalas - credit_applied_halalas), 0)::bigint as n from invoices
                      where customer_id = ${ahmed.customerId} and deleted_at is null
                        and status in ('unpaid','partial','overdue')`),
    )) as unknown as { n: string }[]
    const body = (await call('GET', '/portal/customer/summary', await asAhmed())).json() as {
      counts: { outstandingHalalas: number; activeJobs: number }
      jobs: Array<{ id: string }>
    }
    expect(body.counts.outstandingHalalas).toBe(Number(expected[0]!.n))
    expect(body.jobs.map((j) => j.id)).toContain(ahmed.openJobId)

    const hers = (await call('GET', '/portal/customer/summary', await asFatima())).json() as { jobs: Array<{ id: string }> }
    expect(hers.jobs.map((j) => j.id)).not.toContain(ahmed.openJobId)
  })

  /* F-120: the Payments screen's tiles (invoices held, paid to date, settled)
   * are counted over the customer's whole ledger in SQL, not over a page. */
  it('counts the caller’s invoices, paid total and settled invoices on the server', async () => {
    const expected = (await asPlatform((tx) =>
      tx.execute(sql`select count(*)::int as total,
                            coalesce(sum(paid_halalas), 0)::bigint as paid,
                            count(*) filter (where status in ('paid','credited'))::int as settled
                       from invoices
                      where customer_id = ${ahmed.customerId} and deleted_at is null`),
    )) as unknown as { total: number; paid: string; settled: number }[]
    const body = (await call('GET', '/portal/customer/summary', await asAhmed())).json() as {
      counts: { invoicesTotal: number; paidHalalas: number; invoicesSettled: number }
    }
    expect(body.counts.invoicesTotal).toBe(Number(expected[0]!.total))
    expect(body.counts.paidHalalas).toBe(Number(expected[0]!.paid))
    expect(body.counts.invoicesSettled).toBe(Number(expected[0]!.settled))
    expect(body.counts.invoicesTotal).toBeGreaterThan(0)
  })

  /* Codex review: the dashboard summed `total − paid` while every invoice and
   * payment surface owes `total − paid − credit_applied` (drizzle/0032). An
   * invoice partly settled by an issued credit note overstated the balance. */
  it('nets applied credit out of the outstanding balance, as the invoice routes do', async () => {
    const outstanding = async () =>
      ((await call('GET', '/portal/customer/summary', await asAhmed())).json() as { counts: { outstandingHalalas: number } })
        .counts.outstandingHalalas
    const before = await outstanding()
    await asPlatform((tx) =>
      tx.insert(invoices).values({
        id: ulid(),
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        code: 'PORTAL-INV-CREDIT',
        customerId: ahmed.customerId,
        customerName: 'Ahmed Al-Rashid',
        dueDate: '2030-01-31',
        status: 'partial',
        totalHalalas: 10_000,
        paidHalalas: 2_000,
        creditedHalalas: 3_000,
        creditAppliedHalalas: 3_000,
      }),
    )
    expect((await outstanding()) - before).toBe(10_000 - 2_000 - 3_000)
  })

  it('counts nothing for another organization', async () => {
    const body = (await call('GET', '/portal/customer/summary', await asNeighbour())).json() as {
      counts: Record<string, number>
      jobs: unknown[]
    }
    expect(Object.values(body.counts).every((n) => n === 0)).toBe(true)
    expect(body.jobs).toHaveLength(0)
  })

  it('keeps invoices as a table the customer can only see their own of', async () => {
    const [n] = (await withTenant(harness.handle.db, selfPrincipal(ahmed.customerId, ahmed.userId), (tx) =>
      tx.execute(sql`select count(distinct customer_id)::int as n from invoices`),
    )) as unknown as { n: number }[]
    expect(n!.n).toBeLessThanOrEqual(1)
    void invoices
  })
})

/* F-120 — the customer app's Payments screen. Its Total Paid and invoice
 *  counts used to be a browser sum of the page of invoice cards, so a customer
 *  with more than one page of invoices was shown a total that quietly stopped
 *  at row 25. The four figures now come from this summary, each one aggregate
 *  over every invoice `r_self` lets the caller see, and from nothing else. */
describe('summary (Customer App Payments, F-120)', () => {
  /** One fixture invoice. `credited` / `applied` are credit-note amounts:
   *  they lower the balance, but they are not money the customer paid. */
  interface Spec {
    status: string
    total: number
    paid: number
    credited?: number
    applied?: number
  }

  interface Figures {
    invoicesTotal: number
    invoicesSettled: number
    invoicesOutstanding: number
    paidHalalas: number
  }

  const SETTLED = ['paid', 'credited']
  const OUTSTANDING = ['unpaid', 'partial', 'overdue']

  /* Every status the table knows, so the counts are asked about drafts and
   * ZATCA states as well as about paid and unpaid ones. */
  const CYCLE: readonly Spec[] = [
    { status: 'paid', total: 10_000, paid: 10_000 },
    { status: 'partial', total: 12_000, paid: 3_000, credited: 2_000, applied: 2_000 },
    { status: 'unpaid', total: 8_000, paid: 0 },
    { status: 'overdue', total: 9_000, paid: 0 },
    { status: 'credited', total: 15_000, paid: 0, credited: 15_000, applied: 15_000 },
    { status: 'draft', total: 7_000, paid: 0 },
    { status: 'cancelled', total: 6_000, paid: 0 },
    { status: 'pending_clearance', total: 11_000, paid: 0 },
    { status: 'rejected', total: 5_000, paid: 0 },
  ]
  /* Ahmed's: sixty, well past the 25 rows one page of `GET /invoices` holds. */
  const MINE: readonly Spec[] = Array.from({ length: 60 }, (_, i) => ({
    ...CYCLE[i % CYCLE.length]!,
    total: CYCLE[i % CYCLE.length]!.total + i,
  }))
  /* Fatima's: amounts of their own, so one of hers landing in Ahmed's figures
   * could not hide inside a total that happened to match. */
  const HERS: readonly Spec[] = [
    { status: 'paid', total: 20_000, paid: 20_000 },
    { status: 'paid', total: 30_000, paid: 30_000 },
    { status: 'unpaid', total: 40_000, paid: 0 },
    { status: 'draft', total: 1_000, paid: 0 },
  ]

  /** What the summary must answer for exactly these invoices and no others. */
  function figures(specs: readonly Spec[]): Figures {
    return {
      invoicesTotal: specs.length,
      invoicesSettled: specs.filter((s) => SETTLED.includes(s.status)).length,
      invoicesOutstanding: specs.filter((s) => OUTSTANDING.includes(s.status)).length,
      paidHalalas: specs.reduce((sum, s) => sum + s.paid, 0),
    }
  }

  function plus(a: Figures, b: Figures): Figures {
    return {
      invoicesTotal: a.invoicesTotal + b.invoicesTotal,
      invoicesSettled: a.invoicesSettled + b.invoicesSettled,
      invoicesOutstanding: a.invoicesOutstanding + b.invoicesOutstanding,
      paidHalalas: a.paidHalalas + b.paidHalalas,
    }
  }

  /** The invoices for one customer, under codes nothing else uses. */
  async function addInvoices(customerId: string, customerName: string, code: string, specs: readonly Spec[]): Promise<void> {
    await asPlatform((tx) =>
      tx.insert(invoices).values(
        specs.map((spec, index) => ({
          id: ulid(),
          orgId: SEED.orgId,
          branchId: SEED.mainBranchId,
          code: `${code}-${index}`,
          customerId,
          customerName,
          dueDate: '2030-01-31',
          status: spec.status,
          totalHalalas: spec.total,
          paidHalalas: spec.paid,
          creditedHalalas: spec.credited ?? 0,
          creditAppliedHalalas: spec.applied ?? 0,
          /* `invoices_pending_clearance_is_standard` (drizzle/0047): a
           * document waiting on, or refused by, ZATCA is a standard one. */
          ...(spec.status === 'pending_clearance' || spec.status === 'rejected' ? { zatcaProfile: 'standard' } : {}),
        })),
      ),
    )
  }

  /** The four figures as the server answers them. The whole `counts` object
   *  is read through the contract first, so a field the route stops sending,
   *  or sends as something other than a whole number of halalas, fails here
   *  and not in a screen. */
  async function figuresOnServer(bearer: string): Promise<Figures> {
    const response = await call('GET', '/portal/customer/summary', bearer)
    expect(response.statusCode, response.body).toBe(200)
    const parsed = portalCustomerSummaryCounts.safeParse((response.json() as { counts: unknown }).counts)
    if (!parsed.success) throw new Error(JSON.stringify(parsed.error.issues))
    return {
      invoicesTotal: parsed.data.invoicesTotal,
      invoicesSettled: parsed.data.invoicesSettled,
      invoicesOutstanding: parsed.data.invoicesOutstanding,
      paidHalalas: parsed.data.paidHalalas,
    }
  }

  /* What each customer already had before this block added anything: the
   * file's earlier tests leave invoices behind, and the figures are asserted
   * as "the baseline plus these", never as a number picked to fit. */
  let baseline: { mine: Figures; hers: Figures }

  it('covers every invoice the caller owns, past the first page of the list', async () => {
    const mine = await asAhmed()
    const hers = await asFatima()
    baseline = { mine: await figuresOnServer(mine), hers: await figuresOnServer(hers) }
    await addInvoices(ahmed.customerId, 'Ahmed Al-Rashid', 'PORTAL-INV-PAGE-A', MINE)

    const after = await figuresOnServer(mine)
    expect(after).toEqual(plus(baseline.mine, figures(MINE)))

    /* The page of cards the screen lists stops at 25 rows. The totals reach
     * every row that list would page through, and none that it would not. */
    const page = (await call('GET', '/invoices', mine)).json() as { rows: unknown[]; page: { total: number } }
    expect(page.rows).toHaveLength(25)
    expect(after.invoicesTotal).toBe(page.page.total)
    expect(after.invoicesTotal).toBeGreaterThan(page.rows.length)
  })

  it('counts none of another customer’s invoices, in either direction', async () => {
    const mine = await asAhmed()
    const hers = await asFatima()
    await addInvoices(fatima.customerId, 'Fatima Al-Zahrani', 'PORTAL-INV-PAGE-F', HERS)

    /* Ahmed's figures did not move when Fatima's invoices landed, and are his
     * own sixty and nothing else; Fatima's are her four, and not one of his. */
    expect(await figuresOnServer(mine)).toEqual(plus(baseline.mine, figures(MINE)))
    expect(await figuresOnServer(hers)).toEqual(plus(baseline.hers, figures(HERS)))
  })

  it('answers a customer with no invoices with real zeros, not nulls', async () => {
    expect(await figuresOnServer(await asNour())).toEqual({
      invoicesTotal: 0,
      invoicesSettled: 0,
      invoicesOutstanding: 0,
      paidHalalas: 0,
    })
  })
})
