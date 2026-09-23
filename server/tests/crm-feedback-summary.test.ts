/** `GET /crm/reports/feedback-summary` (BLK-013).
 *
 *  `Customer-Reviews-Ratings` showed an honest GAP state while nothing served
 *  it. `customerFeedback` is real, so the rows come from the generic collection
 *  router; this endpoint exists only for the aggregates, because the list caps
 *  `pageSize` at 200 and a client averaging the page it holds would report one
 *  page's mean as the workshop's (§A10).
 *
 *  Every review below is filed through `POST /customer-feedback` — the same
 *  write path the product uses — so what is asserted is the production path
 *  rather than a fixture. The seeded database already holds feedback, so each
 *  assertion is written against the *delta* this test creates rather than a
 *  fixed total: a test that hardcodes the seed's numbers breaks the day the
 *  seed grows, and would be asserting the seed rather than the endpoint.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

let handle: DbHandle
let env: Env
let app: FastifyInstance

interface Summary {
  reviews: number
  withComment: number
  avgRatingTenths: number | null
  distribution: { rating: number; count: number }[]
  repliesTracked: boolean
}

async function tokenFor(role: RoleId, sub: string): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({ role, org_id: SEED.orgId, branch_id: SEED.mainBranchId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

function req(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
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

async function summary(bearer: string): Promise<Summary> {
  const response = await req('GET', '/crm/reports/feedback-summary', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Summary
}

async function fileReview(
  bearer: string,
  review: { rating: number; comment?: string; customerName?: string },
): Promise<void> {
  const response = await req('POST', '/customer-feedback', bearer, review)
  expect(response.statusCode, response.body).toBe(201)
}

const OWNER = '01JFEEDBACKOWNER0000000001'
const ADVISOR = '01JFEEDBACKADVISOR00000001'
const CUSTOMER = '01JFEEDBACKCUSTOMER0000001'

const starCount = (s: Summary, rating: number): number =>
  s.distribution.find((d) => d.rating === rating)?.count ?? 0

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
})

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('customer feedback summary', () => {
  it('always reports all five stars, so a star nobody gave reads zero rather than being absent', async () => {
    const owner = await tokenFor('owner', OWNER)
    const body = await summary(owner)
    expect(body.distribution.map((d) => d.rating)).toEqual([1, 2, 3, 4, 5])
  })

  it('counts a filed review and places it on its own star', async () => {
    const owner = await tokenFor('owner', OWNER)
    const before = await summary(owner)

    await fileReview(owner, { rating: 4, comment: 'Quick turnaround', customerName: 'Hind Al-Otaibi' })

    const after = await summary(owner)
    expect(after.reviews).toBe(before.reviews + 1)
    expect(starCount(after, 4)).toBe(starCount(before, 4) + 1)
    expect(after.withComment).toBe(before.withComment + 1)
  })

  it('moves the average toward a filed rating, computed over every row and not a page', async () => {
    const owner = await tokenFor('owner', OWNER)
    const before = await summary(owner)
    expect(before.avgRatingTenths).not.toBeNull()

    /* A one-star review must pull the mean down; asserted as a direction rather
     * than a number, since the seed's own reviews are part of the mean. */
    await fileReview(owner, { rating: 1, customerName: 'Unhappy Customer' })

    const after = await summary(owner)
    expect(after.avgRatingTenths).not.toBeNull()
    expect(after.avgRatingTenths!).toBeLessThan(before.avgRatingTenths!)
    /* Tenths, not a float: the value is an integer. */
    expect(Number.isInteger(after.avgRatingTenths!)).toBe(true)
  })

  it('does not count a blank comment as a comment', async () => {
    const owner = await tokenFor('owner', OWNER)
    const before = await summary(owner)

    await fileReview(owner, { rating: 5, comment: '', customerName: 'No Comment' })

    const after = await summary(owner)
    expect(after.reviews).toBe(before.reviews + 1)
    expect(after.withComment).toBe(before.withComment)
  })

  it('states that replies are not tracked rather than reporting a response rate of zero', async () => {
    const owner = await tokenFor('owner', OWNER)
    const body = await summary(owner)
    expect(body.repliesTracked).toBe(false)
    expect(body).not.toHaveProperty('awaitingReply')
    expect(body).not.toHaveProperty('responseRate')
  })

  it('is readable by an advisor, who already lists the reviews', async () => {
    const advisor = await tokenFor('advisor', ADVISOR)
    const response = await req('GET', '/crm/reports/feedback-summary', advisor)
    expect(response.statusCode, response.body).toBe(200)
  })

  it('is refused to a customer, who holds no crm:v', async () => {
    const customer = await tokenFor('customer', CUSTOMER)
    const response = await req('GET', '/crm/reports/feedback-summary', customer)
    expect(response.statusCode).toBe(403)
  })
})
