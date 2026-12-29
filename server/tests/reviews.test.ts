/** The reviews page (BOARD-029): what needs an answer, the call to an unhappy
 *  customer, the managers' alert, the one request for a rating after payment,
 *  and the 90-day figures. Against the database, through the real routes. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { ReviewItem, ReviewList, ReviewSummary } from '@salis/contract'
import { ANONYMISED_PREFIX } from '../src/retention/ports/eraser'
import { asPlatform, call, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let owner: string
let elsewhere: string

beforeAll(async () => {
  kit = await startKit()
  owner = await kit.token('owner')
  elsewhere = await kit.token('owner', { orgId: SEED.otherOrgId })
})

afterAll(() => kit?.close())

const today = () => new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10)
const get = (url: string, bearer = owner) => call(kit.app, 'GET', url, bearer)
const post = (url: string, body: unknown, bearer = owner) => call(kit.app, 'POST', url, bearer, body)

async function insertJob(customerId: string | null, status = 'delivered', stage = 'closed', orgId: string = SEED.orgId) {
  const id = ulid()
  const code = `JC-R-${id.slice(-8)}`
  await asPlatform(
    kit,
    sql`insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, stage)
        values (${id}, ${orgId}, ${orgId === SEED.orgId ? SEED.mainBranchId : null}, ${code}, ${customerId}, 'Test Customer',
                'Toyota RAV4 2023', 'Oil Change', ${status}, ${stage})`,
  )
  return { id, code }
}

async function insertReview(values: {
  rating: number; customerId?: string | null; jobCardId?: string | null; comment?: string; name?: string; daysAgo?: number; orgId?: string
}) {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into customer_feedback (id, org_id, rating, comment, job_card_id, customer_id, customer_name, created_at)
        values (${id}, ${values.orgId ?? SEED.orgId}, ${values.rating}, ${values.comment ?? null}, ${values.jobCardId ?? null},
                ${values.customerId ?? null}, ${values.name ?? 'Written Name'}, now() - make_interval(days => ${values.daysAgo ?? 0}::int))`,
  )
  return id
}

const list = async (filter: string, bearer = owner) => {
  const reply = await get(`/crm/reviews?filter=${filter}`, bearer)
  expect(reply.status, reply.raw).toBe(200)
  return reply.body as ReviewList
}
const find = async (filter: string, id: string): Promise<ReviewItem | undefined> =>
  (await list(filter)).rows.find((row) => row.id === id)

describe('the list', () => {
  it('shows who said what about which car, with a draft answer, until staff reply', async () => {
    const customerId = await insertCustomer(kit, { name: 'Hind Al-Qarni' })
    const job = await insertJob(customerId)
    const id = await insertReview({ rating: 2, jobCardId: job.id, comment: 'I waited an hour' })

    const row = await find('needs-reply', id)
    expect(row).toMatchObject({
      rating: 2, comment: 'I waited an hour', customerName: 'Hind Al-Qarni', jobCardId: job.id, jobCode: job.code,
      vehicle: 'Toyota RAV4 2023', reply: null, call: null,
    })
    expect(row!.phone).toMatch(/^\+966/)
    expect(row!.suggestedReply).toBe('نعتذر يا Hind، سيتواصل معك مدير الفرع اليوم لمراجعة ما حدث.')
    expect((await find('low', id))?.id).toBe(id)

    const sent = await post('/crm/portal-messages', { feedbackId: id, body: 'We are sorry' })
    expect(sent.status, sent.raw).toBe(201)
    expect(await find('needs-reply', id)).toBeUndefined()
    expect((await find('all', id))!.reply).toMatchObject({ body: 'We are sorry' })
  })

  it('asks for no answer where the review names nobody, and counts every review whatever the filter', async () => {
    const id = await insertReview({ rating: 5, name: 'Walk-in' })
    expect(await find('needs-reply', id)).toBeUndefined()
    expect(await find('all', id)).toMatchObject({ customerName: 'Walk-in', phone: null, suggestedReply: null })
    const all = await list('all')
    expect((await list('low')).all).toBe(all.page.total)
    expect(all.latestLow!.rating).toBeLessThanOrEqual(3)
  })

  it('drafts nothing for a customer whose details were erased', async () => {
    const customerId = await insertCustomer(kit)
    const id = await insertReview({ rating: 2, customerId, name: 'Kept Name' })
    await asPlatform(kit, sql`update customers set name = 'Erased customer', phone = ${`${ANONYMISED_PREFIX}${customerId}`} where id = ${customerId}`)
    expect(await find('needs-reply', id)).toBeUndefined()
    expect(await find('low', id)).toMatchObject({ customerName: 'Erased customer', phone: null, suggestedReply: null })
  })

  it('writes the draft in English for a customer who chose it', async () => {
    const customerId = await insertCustomer(kit, { name: 'Omar Saleh' })
    const userId = ulid()
    await asPlatform(kit, sql`insert into users (id, org_id, email, name, role, customer_id)
      values (${userId}, ${SEED.orgId}, ${`${userId}@example.test`}, 'Omar Saleh', 'customer', ${customerId})`)
    await asPlatform(kit, sql`insert into portal_contact_prefs (id, org_id, user_id, preferred_language)
      values (${ulid()}, ${SEED.orgId}, ${userId}, 'en')`)
    const id = await insertReview({ rating: 5, customerId })
    expect((await find('needs-reply', id))!.suggestedReply).toMatch(/^Thank you, Omar!/)
  })

  it('is for staff who work with customers, inside their own workshop', async () => {
    const id = await insertReview({ rating: 1, customerId: await insertCustomer(kit) })
    for (const role of ['technician', 'accountant', 'customer'] as const) {
      expect((await get('/crm/reviews', await kit.token(role))).status, role).toBe(403)
    }
    expect((await list('all', elsewhere)).rows.some((row) => row.id === id)).toBe(false)
    expect((await get('/crm/reviews?filter=nonsense')).status).toBe(400)
  })
})

describe('the call to an unhappy customer', () => {
  const callers = async (id: string, bearer = owner) =>
    (await get(`/crm/reviews/${id}/callers`, bearer)).body.rows as { id: string; name: string; role: string }[]

  it('goes to one person, due today, and the review says who has it', async () => {
    const job = await insertJob(await insertCustomer(kit))
    const id = await insertReview({ rating: 1, jobCardId: job.id })
    const people = await callers(id)
    expect(people.length).toBeGreaterThan(0)
    expect(people.every((person) => !['technician', 'customer', 'accountant', 'superadmin'].includes(person.role))).toBe(true)
    const [first] = people

    const made = await post(`/crm/reviews/${id}/call`, { assigneeId: first!.id })
    expect(made.status, made.raw).toBe(201)
    expect(made.body).toEqual({ assignedTo: first!.name, dueDate: today(), done: false })
    expect((await find('low', id))!.call).toEqual(made.body)

    const [task] = await asPlatform(kit, sql`select title, type, priority, status, assigned_to, due_date::text as due from crm_tasks where feedback_id = ${id}`)
    expect(task).toMatchObject({ type: 'call', priority: 'high', status: 'todo', assigned_to: first!.name, due: today() })
    expect(task!.title).toContain(job.code)
    expect((await get('/crm/tasks?pageSize=200')).raw).toContain(job.code)

    expect((await post(`/crm/reviews/${id}/call`, { assigneeId: first!.id })).status, 'one call a review').toBe(409)
    await asPlatform(kit, sql`update crm_tasks set status = 'done' where feedback_id = ${id}`)
    expect((await find('low', id))!.call!.done).toBe(true)
  })

  it('is offered only to staff who can open it: the branch of the visit, and those who read every branch', async () => {
    const branchId = ulid()
    await asPlatform(kit, sql`insert into branches (id, org_id, name) values (${branchId}, ${SEED.orgId}, 'Second branch')`)
    const person = async (role: string, branch: string | null) => {
      const id = ulid()
      await asPlatform(kit, sql`insert into users (id, org_id, branch_id, email, name, role)
        values (${id}, ${SEED.orgId}, ${branch}, ${`${id}@example.test`}, ${`${role} ${id.slice(-6)}`}, ${role})`)
      return id
    }
    const here = await person('advisor', SEED.mainBranchId)
    const there = await person('advisor', branchId)
    const unplaced = await person('advisor', null)
    const everywhere = await person('owner', branchId)

    const id = await insertReview({ rating: 1, customerId: await insertCustomer(kit) })
    await asPlatform(kit, sql`update customer_feedback set branch_id = ${SEED.mainBranchId} where id = ${id}`)
    const offered = (await callers(id)).map((row) => row.id)
    expect(offered).toEqual(expect.arrayContaining([here, everywhere]))
    expect(offered).not.toContain(there)
    expect(offered).not.toContain(unplaced)
    expect((await post(`/crm/reviews/${id}/call`, { assigneeId: there })).status).toBe(400)

    /* An owner who sits in the other branch files it where the visit was. */
    const visiting = await kit.token('owner', { branchId })
    expect((await post(`/crm/reviews/${id}/call`, { assigneeId: here }, visiting)).status).toBe(201)
    const [task] = await asPlatform(kit, sql`select branch_id from crm_tasks where feedback_id = ${id}`)
    expect(task!.branch_id).toBe(SEED.mainBranchId)

    const unbranched = await insertReview({ rating: 1, customerId: await insertCustomer(kit) })
    await asPlatform(kit, sql`update customer_feedback set branch_id = null where id = ${unbranched}`)
    const anyone = await callers(unbranched, await kit.token('owner', { branchId: null }))
    expect(anyone.map((row) => row.id)).toEqual(expect.arrayContaining([here, there, unplaced, everywhere]))
  })

  it('makes one call when two people press at once', async () => {
    const id = await insertReview({ rating: 2, customerId: await insertCustomer(kit) })
    const assigneeId = (await callers(id))[0]!.id
    const replies = await Promise.all([1, 2].map(() => post(`/crm/reviews/${id}/call`, { assigneeId })))
    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409])
  })

  it('refuses somebody who cannot take it, a review of another workshop, and a role without the grant', async () => {
    const id = await insertReview({ rating: 2, customerId: await insertCustomer(kit) })
    const assigneeId = (await callers(id))[0]!.id
    expect((await post(`/crm/reviews/${id}/call`, { assigneeId: ulid() })).status).toBe(400)
    expect((await post(`/crm/reviews/${id}/call`, {})).status).toBe(400)
    expect((await post(`/crm/reviews/${id}/call`, { assigneeId }, elsewhere)).status).toBe(404)
    expect((await get(`/crm/reviews/${id}/callers`, elsewhere)).status).toBe(404)
    expect((await post(`/crm/reviews/${id}/call`, { assigneeId }, await kit.token('technician'))).status).toBe(403)
  })
})

describe('a low rating from the customer', () => {
  const alerts = (code: string) =>
    asPlatform(kit, sql`select title, message, severity, link from notifications where message like ${`%${code}`} and title = 'A customer left a low rating'`)

  it('tells the managers at once, with the stars and the job and not the words', async () => {
    const customerId = await insertCustomer(kit)
    const customer = await kit.token('customer', { customerId })
    const low = await insertJob(customerId)
    const high = await insertJob(customerId)
    const said = await post('/portal/customer/reviews', { jobCardId: low.id, rating: 3, comment: 'Too slow' }, customer)
    expect(said.status, said.raw).toBe(201)
    expect(said.body).toMatchObject({ rating: 3, jobCode: low.code })
    expect((await post('/portal/customer/reviews', { jobCardId: high.id, rating: 4 }, customer)).status).toBe(201)

    expect(await alerts(low.code)).toEqual([
      { title: 'A customer left a low rating', message: `3★ · ${low.code}`, severity: 'warning', link: '/customer-reviews-ratings' },
    ])
    expect(await alerts(high.code)).toEqual([])
  })
})

describe('asking for a rating', () => {
  const invoice = async (customerId: string, jobCardId: string, total = 11_500) => {
    const id = ulid()
    await asPlatform(kit, sql`insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, job_card_id, due_date, status,
        subtotal_halalas, total_halalas, paid_halalas, issued_at)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`INV-R-${id.slice(-8)}`}, ${customerId}, 'Test Customer', ${jobCardId},
        '2026-12-31', 'unpaid', ${total}, ${total}, 0, now())`)
    return id
  }
  const pay = async (invoiceId: string, amountHalalas = 11_500) => {
    const reply = await kit.app.inject({
      method: 'POST',
      url: `/api/v1/invoices/${invoiceId}/payments`,
      headers: { authorization: `Bearer ${owner}`, 'content-type': 'application/json', 'idempotency-key': ulid() },
      payload: JSON.stringify({ amountHalalas, method: 'Cash' }),
    })
    expect(reply.statusCode, reply.body).toBe(201)
  }
  const notices = (customerId: string) =>
    asPlatform(kit, sql`select title, body, link, category from customer_notifications
                         where customer_id = ${customerId} and link = '/customer-app/orders'`)

  it('happens once, when the invoice for the finished visit is paid in full', async () => {
    const customerId = await insertCustomer(kit)
    const job = await insertJob(customerId)
    const first = await invoice(customerId, job.id)
    await pay(first, 5_000)
    expect(await notices(customerId), 'part of it is still owed').toEqual([])
    await pay(first, 6_500)
    const asked = await notices(customerId)
    expect(asked).toEqual([expect.objectContaining({ title: 'كيف كانت زيارتك؟', category: 'service' })])
    expect(String(asked[0]!.body)).toContain(job.code)

    /* The invoice is withdrawn and raised again. */
    await asPlatform(kit, sql`update invoices set deleted_at = now() where id = ${first}`)
    await pay(await invoice(customerId, job.id))
    expect(await notices(customerId), 'one request a visit').toHaveLength(1)
  })

  it('waits for the work to finish when the visit was paid for first', async () => {
    const customerId = await insertCustomer(kit)
    const job = await insertJob(customerId, 'in_progress', 'qc')
    await pay(await invoice(customerId, job.id))
    expect(await notices(customerId)).toEqual([])
    const manager = await kit.token('manager')
    const { items } = (await get('/workshop/qc-checklist', manager)).body as { items: { key: string }[] }
    const checked = await post(`/jobs/${job.id}/qc-result`, { result: 'pass', items: items.map(({ key }) => ({ key, passed: true })) }, manager)
    expect(checked.status, checked.raw).toBe(201)
    const [now] = await asPlatform(kit, sql`select stage from job_cards where id = ${job.id}`)
    if (now!.stage === 'qc') {
      const moved = await post(`/jobs/${job.id}/transition`, { to: 'delivery' }, manager)
      expect(moved.status, moved.raw).toBe(200)
    }
    expect(await notices(customerId)).toHaveLength(1)
  })

  it('is not sent to somebody who already rated the visit, or who turned every service message off', async () => {
    const rated = await insertCustomer(kit)
    const ratedJob = await insertJob(rated)
    await insertReview({ rating: 5, customerId: rated, jobCardId: ratedJob.id })
    await pay(await invoice(rated, ratedJob.id))
    expect(await notices(rated)).toEqual([])

    const refuse = async (customerId: string, channels: string[]) => {
      for (const channel of channels) {
        await asPlatform(kit, sql`insert into customer_notification_preferences (id, org_id, customer_id, channel, event, enabled)
          values (${ulid()}, ${SEED.orgId}, ${customerId}, ${channel}, 'service', false)`)
      }
    }
    const quiet = await insertCustomer(kit)
    await refuse(quiet, ['sms', 'whatsapp', 'email'])
    await pay(await invoice(quiet, (await insertJob(quiet)).id))
    expect(await notices(quiet)).toEqual([])

    const noSms = await insertCustomer(kit)
    await refuse(noSms, ['sms'])
    await pay(await invoice(noSms, (await insertJob(noSms)).id))
    expect(await notices(noSms)).toHaveLength(1)
  })
})

describe('the figures', () => {
  /** The second seeded organization has no reviews of its own. */
  const summary = async () => (await get('/crm/reports/feedback-summary', elsewhere)).body as ReviewSummary
  const orgId = SEED.otherOrgId

  it('cover the last 90 days, the customers who rated, and the subject that keeps coming up', async () => {
    expect(await summary()).toMatchObject({ reviews: 0, avgRatingTenths: null, ratedCustomersPct: null, topic: null })

    const happy = await insertCustomer(kit, { orgId, branchId: null })
    const silent = await insertCustomer(kit, { orgId, branchId: null })
    const job = await insertJob(happy, 'delivered', 'closed', orgId)
    await insertJob(happy, 'delivered', 'closed', orgId)
    await insertJob(silent, 'delivered', 'closed', orgId)
    await insertReview({ orgId, rating: 4, jobCardId: job.id, customerId: happy, comment: 'سريع، لكن مكان الانتظار حار' })
    await insertReview({ orgId, rating: 1, daysAgo: 91, comment: 'انتظرت كثيراً' })
    expect(await summary()).toMatchObject({ reviews: 1, withComment: 1, avgRatingTenths: 40, ratedCustomersPct: 50, topic: null })

    for (const comment of ['I waited an hour', 'والانتظار طويل', 'Good price', 'Fine']) {
      await insertReview({ orgId, rating: 3, comment })
    }
    await insertReview({ orgId, rating: 5, comment: 'No waiting at all' })
    expect((await summary()).topic).toEqual({ topic: 'waiting', mentions: 3, of: 5 })
  })
})
