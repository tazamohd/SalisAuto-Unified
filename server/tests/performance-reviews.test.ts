/** Performance reviews (BLK-013, pack U) — the `performanceReviews` and
 *  `performanceCriteria` collections, the submit/acknowledge/mine routes in
 *  `src/routes/performance-reviews.ts`, and the database rules behind them
 *  (`drizzle/0040_staff_scheduling_reviews.sql`).
 *
 *  The rules worth proving: nobody reviews themselves (in the writer, at
 *  submission, and as a CHECK); every rating is an integer from 1 to 5 (as a
 *  CHECK, not only in the API); the lifecycle only moves forward and only by its
 *  two actions; only the employee reviewed may acknowledge; and the employee
 *  never sees a draft about themselves — `/mine` does not return one and RLS
 *  hides it whatever their role.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import { auditLog, employees, users } from '../src/db/schema'
import type { Tx } from '../src/db/tenant'
import { startHarness, SEED, type Harness, type TokenOverrides } from './harness'

let harness: Harness
let admin: DbHandle

type Review = {
  _id: string
  _version: number
  employeeId: string
  employeeName: string
  reviewerId: string
  reviewerName: string
  periodStart: string
  periodEnd: string
  ratings: Record<string, number>
  averageRating: number | null
  comments: string | null
  employeeComment: string | null
  status: 'draft' | 'submitted' | 'acknowledged'
  submittedAt: string | null
  acknowledgedAt: string | null
}

function req(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const token = (role: RoleId, overrides: Partial<TokenOverrides> = {}) => harness.token(role, overrides)

async function asPlatform<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return fn(tx as unknown as Tx)
  })
}

async function userIdFor(email: string): Promise<string> {
  const [user] = await asPlatform((tx) =>
    tx.select({ id: users.id }).from(users).where(and(eq(users.orgId, SEED.orgId), eq(users.email, email))).limit(1),
  )
  if (!user) throw new Error(`the seed carries no ${email}`)
  return user.id
}

async function employeeIdFor(name: string): Promise<string> {
  const [employee] = await asPlatform((tx) =>
    tx.select({ id: employees.id }).from(employees).where(and(eq(employees.orgId, SEED.orgId), eq(employees.name, name))).limit(1),
  )
  if (!employee) throw new Error(`the seed carries no employee ${name}`)
  return employee.id
}

const ALL_FOUR = { QUALITY: 4, PRODUCTIVITY: 3, ATTENDANCE: 5, TEAMWORK: 4 }

let ownerId: string
let managerId: string
let hrId: string
let fatima: string
let nasser: string
let omar: string
let ahmed: string
let saeed: string

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  ownerId = await userIdFor('owner@salisauto.sa')
  managerId = await userIdFor('manager@salisauto.sa')
  hrId = await userIdFor('hr@salisauto.sa')
  fatima = await employeeIdFor('Fatima Al-Zahrani')
  nasser = await employeeIdFor('Nasser Al-Dosari')
  omar = await employeeIdFor('Omar Al-Ghamdi')
  ahmed = await employeeIdFor('Ahmed Al-Rashid')
  saeed = await employeeIdFor('Saeed Al-Zahrani')
}, 120_000)

afterAll(async () => {
  await harness?.close()
  await admin?.close()
})

const asOwner = () => token('owner', { sub: ownerId })
const asManager = () => token('manager', { sub: managerId })
const asHr = () => token('hr', { sub: hrId })
const asTech = () => token('technician', { sub: SEED.techUserId })

describe('the seeded criteria and reviews', () => {
  it('serves the four demo criteria, org-wide', async () => {
    const response = await req('GET', '/performance/criteria', await asHr())
    expect(response.statusCode, response.body).toBe(200)
    const { rows } = response.json() as { rows: { code: string; label: string; active: boolean }[] }
    expect(rows.map((row) => row.code)).toEqual(['QUALITY', 'PRODUCTIVITY', 'ATTENDANCE', 'TEAMWORK'])
    /* A second-branch manager reads the same list: NULL branch. */
    const second = await req('GET', '/performance/criteria', await token('manager', { branchId: SEED.secondBranchId }))
    expect((second.json() as { rows: unknown[] }).rows).toHaveLength(4)
  })

  it('derives the average and never stores it', async () => {
    const response = await req('GET', '/performance-reviews?pageSize=50', await asOwner())
    expect(response.statusCode, response.body).toBe(200)
    const { rows } = response.json() as { rows: Review[] }
    const acknowledged = rows.find((row) => row.employeeName === 'Saeed Al-Zahrani')!
    expect(acknowledged.status).toBe('acknowledged')
    expect(acknowledged.averageRating).toBe(4.3)
    const draft = rows.find((row) => row.employeeName === 'Ahmed Al-Rashid')!
    expect(draft.status).toBe('draft')
    expect(draft.averageRating).toBe(4.5)
  })
})

describe('creating a review', () => {
  it('lets a manager draft one, recording them as the reviewer', async () => {
    const response = await req('POST', '/performance-reviews', await asManager(), {
      employeeId: fatima,
      periodStart: '2026-07-01',
      periodEnd: '2026-09-30',
      ratings: { QUALITY: 4 },
      status: 'acknowledged',
    })
    expect(response.statusCode, response.body).toBe(201)
    const review = response.json() as Review
    expect(review.status).toBe('draft')
    expect(review.reviewerId).toBe(managerId)
    expect(review.reviewerName).toBe('Branch Manager')
    expect(review.employeeName).toBe('Fatima Al-Zahrani')
    expect(review.averageRating).toBe(4)
  })

  it('lets HR draft one, with no ratings yet — and the average is null, not 0', async () => {
    const response = await req('POST', '/performance-reviews', await asHr(), {
      employeeId: nasser,
      periodStart: '2026-07-01',
      periodEnd: '2026-09-30',
    })
    expect(response.statusCode, response.body).toBe(201)
    expect((response.json() as Review).averageRating).toBeNull()
  })

  it('refuses a second live review of the same person for the same period', async () => {
    const response = await req('POST', '/performance-reviews', await asOwner(), {
      employeeId: nasser,
      periodStart: '2026-07-01',
      periodEnd: '2026-09-30',
    })
    expect(response.statusCode, response.body).toBe(409)
  })

  it('refuses a period that ends before it starts, and an unknown or out-of-range rating', async () => {
    const hr = await asHr()
    const backwards = await req('POST', '/performance-reviews', hr, { employeeId: omar, periodStart: '2026-07-01', periodEnd: '2026-06-30' })
    expect(backwards.statusCode).toBe(400)
    const unknown = await req('POST', '/performance-reviews', hr, {
      employeeId: omar,
      periodStart: '2026-01-01',
      periodEnd: '2026-03-31',
      ratings: { BOGUS: 3 },
    })
    expect(unknown.statusCode, unknown.body).toBe(400)
    expect(unknown.json().error.field).toBe('ratings')
    const six = await req('POST', '/performance-reviews', hr, {
      employeeId: omar,
      periodStart: '2026-01-01',
      periodEnd: '2026-03-31',
      ratings: { QUALITY: 6 },
    })
    expect(six.statusCode).toBe(400)
  })
})

describe('no self-review', () => {
  it('refuses a review of the employee linked to the caller', async () => {
    const linked = await req('PATCH', `/employees/${omar}`, await asHr(), { userId: managerId })
    expect(linked.statusCode, linked.body).toBe(200)
    expect(linked.json().userId).toBe(managerId)

    const response = await req('POST', '/performance-reviews', await asManager(), {
      employeeId: omar,
      periodStart: '2026-07-01',
      periodEnd: '2026-09-30',
    })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.message).toBe('You cannot review yourself.')

    await req('PATCH', `/employees/${omar}`, await asHr(), { userId: null })
  })

  it('refuses linking an employee to a login of another organization', async () => {
    const neighbourUser = ulid()
    await asPlatform((tx) =>
      tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role)
        values (${neighbourUser}, ${SEED.otherOrgId}, ${SEED.otherBranchId}, 'neighbour-hr@example.sa', 'Neighbour', 'hr')
      `),
    )
    const response = await req('PATCH', `/employees/${omar}`, await asHr(), { userId: neighbourUser })
    expect(response.statusCode).toBe(422)
  })

  it('is a CHECK in the database, not only a rule in the API', async () => {
    await expect(
      asPlatform((tx) =>
        tx.execute(sql`
          insert into performance_reviews (id, org_id, branch_id, employee_id, employee_name, employee_user_id,
                                           reviewer_id, reviewer_name, period_start, period_end)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${saeed}, 'Saeed', ${SEED.techUserId},
                  ${SEED.techUserId}, 'Saeed', '2025-01-01', '2025-03-31')
        `),
      ),
    ).rejects.toMatchObject({ cause: { constraint_name: 'performance_reviews_no_self_review' } })
  })
})

describe('a login linked after the draft was written', () => {
  /* The review finding this block answers: `employee_user_id` is a copy, and a
   * draft written before its subject had a login carried NULL — the branch of
   * `r_subject_draft` that admits everyone. The subject here is a second
   * branch manager, so they hold `performance:vce` and could otherwise read
   * and PATCH the draft about themselves. */
  let subjectUser: string
  let draftId: string
  const asSubject = () => token('manager', { sub: subjectUser })

  const copyOf = async (id: string) => {
    const result = await asPlatform((tx) =>
      tx.execute(sql`select employee_user_id from performance_reviews where id = ${id}`),
    )
    return (result as unknown as { employee_user_id: string | null }[])[0]?.employee_user_id ?? null
  }

  beforeAll(async () => {
    subjectUser = ulid()
    await asPlatform((tx) =>
      tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role)
        values (${subjectUser}, ${SEED.orgId}, ${SEED.mainBranchId}, 'omar.login@salisauto.sa', 'Omar Al-Ghamdi', 'manager')
      `),
    )
    const draft = await req('POST', '/performance-reviews', await asManager(), {
      employeeId: omar,
      periodStart: '2025-10-01',
      periodEnd: '2025-12-31',
      ratings: { QUALITY: 2 },
    })
    expect(draft.statusCode, draft.body).toBe(201)
    draftId = (draft.json() as Review)._id
    expect(await copyOf(draftId)).toBeNull()
  })

  it('is a colleague\'s draft before the link, and invisible to its subject after it', async () => {
    const before = await req('GET', `/performance-reviews/${draftId}`, await asSubject())
    expect(before.statusCode, before.body).toBe(200)

    const linked = await req('PATCH', `/employees/${omar}`, await asHr(), { userId: subjectUser })
    expect(linked.statusCode, linked.body).toBe(200)
    expect(await copyOf(draftId)).toBe(subjectUser)

    const subject = await asSubject()
    expect((await req('GET', `/performance-reviews/${draftId}`, subject)).statusCode).toBe(404)
    const patched = await req('PATCH', `/performance-reviews/${draftId}`, subject, { ratings: { QUALITY: 5 } })
    expect(patched.statusCode, patched.body).toBe(404)
    const list = await req('GET', '/performance-reviews?pageSize=100', subject)
    expect(list.statusCode, list.body).toBe(200)
    expect((list.json() as { rows: Review[] }).rows.map((row) => row._id)).not.toContain(draftId)

    /* The reviewer still sees it, unchanged. */
    const reviewer = await req('GET', `/performance-reviews/${draftId}`, await asManager())
    expect(reviewer.statusCode, reviewer.body).toBe(200)
    expect((reviewer.json() as Review).ratings).toEqual({ QUALITY: 2 })
  })

  it('refuses the subject\'s edit in the writer too, when the copy is stale', async () => {
    /* Only a direct write can make the copy stale now; the writer's own re-read
     * of the live link is what refuses the edit, and a legitimate edit
     * refreshes the copy. */
    await asPlatform((tx) => tx.execute(sql`update performance_reviews set employee_user_id = null where id = ${draftId}`))
    const patched = await req('PATCH', `/performance-reviews/${draftId}`, await asSubject(), { ratings: { QUALITY: 5 } })
    expect(patched.statusCode, patched.body).toBe(404)

    const reviewer = await req('PATCH', `/performance-reviews/${draftId}`, await asManager(), { comments: 'Steady quarter.' })
    expect(reviewer.statusCode, reviewer.body).toBe(200)
    expect((reviewer.json() as Review).ratings).toEqual({ QUALITY: 2 })
    expect(await copyOf(draftId)).toBe(subjectUser)
  })

  it('refuses linking the employee to the reviewer of their open review', async () => {
    const response = await req('PATCH', `/employees/${omar}`, await asHr(), { userId: managerId })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.field).toBe('userId')
    expect(await copyOf(draftId)).toBe(subjectUser)
  })

  it('keeps the last known subject on an unlink, and leaves no link behind for later tests', async () => {
    /* Copying the NULL would switch `r_subject_draft` off for this draft. */
    const response = await req('PATCH', `/employees/${omar}`, await asHr(), { userId: null })
    expect(response.statusCode, response.body).toBe(200)
    expect(await copyOf(draftId)).toBe(subjectUser)
    expect((await req('GET', `/performance-reviews/${draftId}`, await asSubject())).statusCode).toBe(404)

    /* A legitimate edit with the employee unlinked keeps the copy, too. */
    const edited = await req('PATCH', `/performance-reviews/${draftId}`, await asManager(), { comments: 'Still steady.' })
    expect(edited.statusCode, edited.body).toBe(200)
    expect(await copyOf(draftId)).toBe(subjectUser)
  })
})

describe('an HR officer who is the subject of a draft', () => {
  /* The review finding this block answers: an unlink used to copy NULL onto
   * the open reviews, and any `hr:e` holder could PATCH the link on their own
   * employee record. The subject — an HR officer — unlinked themselves, read
   * and edited the draft about them, re-linked, and (holding `performance:a`)
   * could have submitted and acknowledged it. Now an unlink keeps the last
   * known subject, and nobody moves the link on their own record. */
  let hr2: string
  let draftId: string
  const asHr2 = () => token('hr', { sub: hr2 })

  beforeAll(async () => {
    hr2 = ulid()
    await asPlatform((tx) =>
      tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role)
        values (${hr2}, ${SEED.orgId}, ${SEED.mainBranchId}, 'hr2.omar@salisauto.sa', 'Omar Al-Ghamdi', 'hr')
      `),
    )
  })

  it('may not link a record to their own login', async () => {
    const response = await req('PATCH', `/employees/${omar}`, await asHr2(), { userId: hr2 })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.field).toBe('userId')
  })

  it('is linked by another HR officer, and then cannot see the draft about them', async () => {
    const linked = await req('PATCH', `/employees/${omar}`, await asHr(), { userId: hr2 })
    expect(linked.statusCode, linked.body).toBe(200)

    const draft = await req('POST', '/performance-reviews', await asManager(), {
      employeeId: omar,
      periodStart: '2024-01-01',
      periodEnd: '2024-03-31',
      ratings: { QUALITY: 2 },
    })
    expect(draft.statusCode, draft.body).toBe(201)
    draftId = (draft.json() as Review)._id
    expect((await req('GET', `/performance-reviews/${draftId}`, await asHr2())).statusCode).toBe(404)
  })

  it('may not unlink or re-link their own record', async () => {
    const unlink = await req('PATCH', `/employees/${omar}`, await asHr2(), { userId: null })
    expect(unlink.statusCode, unlink.body).toBe(422)
    expect(unlink.json().error.field).toBe('userId')
    const relink = await req('PATCH', `/employees/${omar}`, await asHr2(), { userId: managerId })
    expect(relink.statusCode, relink.body).toBe(422)

    const [row] = await asPlatform((tx) =>
      tx.select({ userId: employees.userId }).from(employees).where(eq(employees.id, omar)).limit(1),
    )
    expect(row?.userId).toBe(hr2)
  })

  it('stays shut out of the draft after someone else unlinks them: read, patch, submit, relink', async () => {
    const unlink = await req('PATCH', `/employees/${omar}`, await asHr(), { userId: null })
    expect(unlink.statusCode, unlink.body).toBe(200)

    const subject = await asHr2()
    expect((await req('GET', `/performance-reviews/${draftId}`, subject)).statusCode).toBe(404)
    const patched = await req('PATCH', `/performance-reviews/${draftId}`, subject, { ratings: { QUALITY: 5 } })
    expect(patched.statusCode, patched.body).toBe(404)
    const submitted = await req('POST', `/performance-reviews/${draftId}/submit`, subject)
    expect(submitted.statusCode, submitted.body).toBe(404)
    const list = await req('GET', '/performance-reviews?pageSize=100', subject)
    expect((list.json() as { rows: Review[] }).rows.map((row) => row._id)).not.toContain(draftId)

    /* Still not theirs to re-link, unlinked or not. */
    const relink = await req('PATCH', `/employees/${omar}`, subject, { userId: hr2 })
    expect(relink.statusCode, relink.body).toBe(422)

    /* The draft is as the reviewer left it. */
    const reviewer = await req('GET', `/performance-reviews/${draftId}`, await asManager())
    expect(reviewer.statusCode, reviewer.body).toBe(200)
    expect((reviewer.json() as Review).ratings).toEqual({ QUALITY: 2 })
  })
})

describe("a draft is its reviewer's own", () => {
  /* A second branch manager holds the same `performance:vce` and reads the
   * draft under r_branch; without the writer's reviewer check they could
   * rewrite it and have it submitted under the first manager's name. */
  it("refuses another manager's edit and lets HR (performance:a) edit", async () => {
    const secondManager = ulid()
    await asPlatform((tx) =>
      tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role)
        values (${secondManager}, ${SEED.orgId}, ${SEED.mainBranchId}, 'manager.two@salisauto.sa', 'Second Manager', 'manager')
      `),
    )
    const draft = await req('POST', '/performance-reviews', await asManager(), {
      employeeId: ahmed,
      periodStart: '2025-04-01',
      periodEnd: '2025-06-30',
      ratings: { QUALITY: 3 },
    })
    expect(draft.statusCode, draft.body).toBe(201)
    const id = (draft.json() as Review)._id

    const other = await req('PATCH', `/performance-reviews/${id}`, await token('manager', { sub: secondManager }), {
      ratings: { QUALITY: 1 },
    })
    expect(other.statusCode, other.body).toBe(403)

    const hr = await req('PATCH', `/performance-reviews/${id}`, await asHr(), { comments: 'Calibrated by HR.' })
    expect(hr.statusCode, hr.body).toBe(200)
    expect((hr.json() as Review).ratings).toEqual({ QUALITY: 3 })

    const own = await req('PATCH', `/performance-reviews/${id}`, await asManager(), { ratings: { QUALITY: 4 } })
    expect(own.statusCode, own.body).toBe(200)
  })
})

describe('the ratings CHECK', () => {
  for (const [label, ratings] of [
    ['a 6', '{"QUALITY": 6}'],
    ['a 0', '{"QUALITY": 0}'],
    ['a fraction', '{"QUALITY": 2.5}'],
    ['a string', '{"QUALITY": "3"}'],
    ['an array', '[3]'],
  ] as const) {
    it(`refuses ${label} written directly`, async () => {
      await expect(
        asPlatform((tx) =>
          tx.execute(sql`
            insert into performance_reviews (id, org_id, branch_id, employee_id, employee_name,
                                             reviewer_id, reviewer_name, period_start, period_end, ratings)
            values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${omar}, 'Omar',
                    ${ownerId}, 'Owner', '2025-04-01', '2025-06-30', ${ratings}::jsonb)
          `),
        ),
      ).rejects.toMatchObject({ cause: { constraint_name: 'performance_reviews_ratings_1_to_5' } })
    })
  }

  it('accepts integers from 1 to 5', async () => {
    await asPlatform((tx) =>
      tx.execute(sql`
        insert into performance_reviews (id, org_id, branch_id, employee_id, employee_name,
                                         reviewer_id, reviewer_name, period_start, period_end, ratings)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${omar}, 'Omar',
                ${ownerId}, 'Owner', '2025-07-01', '2025-09-30', '{"QUALITY": 1, "TEAMWORK": 5}'::jsonb)
      `),
    )
  })
})

describe('the lifecycle', () => {
  let reviewId: string

  beforeAll(async () => {
    const response = await req('POST', '/performance-reviews', await asManager(), {
      employeeId: ahmed,
      periodStart: '2026-07-01',
      periodEnd: '2026-09-30',
      ratings: { QUALITY: 5 },
    })
    expect(response.statusCode, response.body).toBe(201)
    reviewId = (response.json() as Review)._id
  })

  it('refuses a status carried by a PATCH, naming the actions', async () => {
    const response = await req('PATCH', `/performance-reviews/${reviewId}`, await asManager(), { status: 'submitted' })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.field).toBe('status')
    expect(response.json().error.message).toContain('Submit it, or have the employee acknowledge it.')
  })

  it('refuses submission until every active criterion is rated', async () => {
    const response = await req('POST', `/performance-reviews/${reviewId}/submit`, await asManager())
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.field).toBe('ratings')
    expect(response.json().error.message).toContain('PRODUCTIVITY')
  })

  it('refuses submission by a manager who is not the reviewer, and lets HR submit on their behalf', async () => {
    const rated = await req('PATCH', `/performance-reviews/${reviewId}`, await asManager(), { ratings: ALL_FOUR, comments: 'Solid quarter.' })
    expect(rated.statusCode, rated.body).toBe(200)

    const otherManager = await token('manager', { sub: '01JOTHERMANAGERMAIN000001' })
    const refused = await req('POST', `/performance-reviews/${reviewId}/submit`, otherManager)
    expect(refused.statusCode, refused.body).toBe(403)

    const submitted = await req('POST', `/performance-reviews/${reviewId}/submit`, await asHr())
    expect(submitted.statusCode, submitted.body).toBe(200)
    const review = submitted.json() as Review
    expect(review.status).toBe('submitted')
    expect(review.submittedAt).not.toBeNull()
  })

  it('answers a second submit with 409, and freezes the content', async () => {
    const again = await req('POST', `/performance-reviews/${reviewId}/submit`, await asManager())
    expect(again.statusCode).toBe(409)
    const edit = await req('PATCH', `/performance-reviews/${reviewId}`, await asManager(), { comments: 'rewritten' })
    expect(edit.statusCode, edit.body).toBe(409)
    expect(edit.json().error.message).toBe('A submitted review is frozen; it cannot be edited.')
  })

  it('writes an audit row for the submission', async () => {
    const rows = await asPlatform((tx) =>
      tx
        .select({ action: auditLog.action, after: auditLog.after, actorId: auditLog.actorId })
        .from(auditLog)
        .where(and(eq(auditLog.entity, 'performance_review'), eq(auditLog.entityId, reviewId), eq(auditLog.action, 'transition'))),
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]!.actorId).toBe(hrId)
    expect((rows[0]!.after as { status: string }).status).toBe('submitted')
  })
})

describe('acknowledging, and what the employee sees', () => {
  let draftAboutTech: string
  let submittedAboutTech: string

  beforeAll(async () => {
    const hr = await asHr()
    const draft = await req('POST', '/performance-reviews', hr, {
      employeeId: saeed,
      periodStart: '2026-07-01',
      periodEnd: '2026-09-30',
      ratings: { QUALITY: 3 },
    })
    expect(draft.statusCode, draft.body).toBe(201)
    draftAboutTech = (draft.json() as Review)._id

    const other = await req('POST', '/performance-reviews', hr, {
      employeeId: saeed,
      periodStart: '2026-01-01',
      periodEnd: '2026-03-31',
      ratings: ALL_FOUR,
    })
    expect(other.statusCode, other.body).toBe(201)
    submittedAboutTech = (other.json() as Review)._id
    const submitted = await req('POST', `/performance-reviews/${submittedAboutTech}/submit`, hr)
    expect(submitted.statusCode, submitted.body).toBe(200)
  })

  it('never shows the employee a draft about them', async () => {
    const response = await req('GET', '/performance-reviews/mine', await asTech())
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as { rows: Review[]; criteria: { code: string; label: string }[] }
    expect(body.rows.every((row) => row.status !== 'draft')).toBe(true)
    expect(body.rows.map((row) => row._id)).not.toContain(draftAboutTech)
    expect(body.rows.map((row) => row._id)).toContain(submittedAboutTech)
    expect(body.rows.map((row) => row.status)).toContain('acknowledged')
    /* The labels ride along: the technician holds no `hr:v`. */
    expect(body.criteria.find((c) => c.code === 'QUALITY')?.label).toBe('Quality of work')
  })

  it('hides the draft from its subject under RLS, so acknowledging it is a 404', async () => {
    const response = await req('POST', `/performance-reviews/${draftAboutTech}/acknowledge`, await asTech(), {})
    expect(response.statusCode).toBe(404)
  })

  it('refuses acknowledgement by anyone but the employee reviewed — the owner included', async () => {
    const response = await req('POST', `/performance-reviews/${submittedAboutTech}/acknowledge`, await asOwner(), {})
    expect(response.statusCode, response.body).toBe(403)
  })

  it('lets the employee acknowledge, with a comment, and audits it', async () => {
    const response = await req('POST', `/performance-reviews/${submittedAboutTech}/acknowledge`, await asTech(), {
      employeeComment: 'Agreed on the attendance point.',
    })
    expect(response.statusCode, response.body).toBe(200)
    const review = response.json() as Review
    expect(review.status).toBe('acknowledged')
    expect(review.acknowledgedAt).not.toBeNull()
    expect(review.employeeComment).toBe('Agreed on the attendance point.')

    const audit = await asPlatform((tx) =>
      tx
        .select({ actorId: auditLog.actorId })
        .from(auditLog)
        .where(and(eq(auditLog.entity, 'performance_review'), eq(auditLog.entityId, submittedAboutTech))),
    )
    expect(audit.map((row) => row.actorId)).toContain(SEED.techUserId)
  })

  it('treats acknowledged as final', async () => {
    const again = await req('POST', `/performance-reviews/${submittedAboutTech}/acknowledge`, await asTech(), {})
    expect(again.statusCode).toBe(409)
    const resubmit = await req('POST', `/performance-reviews/${submittedAboutTech}/submit`, await asHr())
    expect(resubmit.statusCode, resubmit.body).toBe(422)
    expect(resubmit.json().error.message).toContain('final')
  })

  it('refuses /mine to portal accounts', async () => {
    expect((await req('GET', '/performance-reviews/mine', await token('customer'))).statusCode).toBe(403)
    expect((await req('GET', '/performance-reviews/mine', await token('supplier'))).statusCode).toBe(403)
  })
})

describe('who may read the management list', () => {
  it('refuses accountant, superadmin and technician', async () => {
    for (const role of ['accountant', 'superadmin', 'technician'] as const) {
      const response = await req('GET', '/performance-reviews', await token(role))
      expect(response.statusCode, role).toBe(403)
    }
  })
})

describe('an organization with no criteria', () => {
  it('cannot submit a review — nothing is provisioned for a new tenant', async () => {
    const neighbour = await token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JNEIGHBOUROWNER00000001' })
    const criteria = await req('GET', '/performance/criteria', neighbour)
    expect((criteria.json() as { rows: unknown[] }).rows).toHaveLength(0)

    const employee = await req('POST', '/employees', neighbour, { name: 'Neighbour Mechanic', salaryHalalas: 0 })
    expect(employee.statusCode, employee.body).toBe(201)
    const review = await req('POST', '/performance-reviews', neighbour, {
      employeeId: (employee.json() as { _id: string })._id,
      periodStart: '2026-07-01',
      periodEnd: '2026-09-30',
    })
    expect(review.statusCode, review.body).toBe(201)
    const submitted = await req('POST', `/performance-reviews/${(review.json() as Review)._id}/submit`, neighbour)
    expect(submitted.statusCode, submitted.body).toBe(422)
    expect(submitted.json().error.field).toBe('ratings')
  })
})

describe('tenant isolation', () => {
  it("never shows another organization this org's reviews", async () => {
    const mine = (await req('GET', '/performance-reviews?pageSize=50', await asOwner())).json() as { rows: Review[] }
    const someId = mine.rows[0]!._id
    const neighbour = await token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JNEIGHBOUROWNER00000001' })
    const list = (await req('GET', '/performance-reviews?pageSize=50', neighbour)).json() as { rows: Review[] }
    expect(list.rows.map((row) => row._id)).not.toContain(someId)
    expect(list.rows.every((row) => row.employeeName === 'Neighbour Mechanic')).toBe(true)
    expect((await req('GET', `/performance-reviews/${someId}`, neighbour)).statusCode).toBe(404)
    expect((await req('POST', `/performance-reviews/${someId}/submit`, neighbour)).statusCode).toBe(404)
  })
})
