/** `GET /ai/reports/usage-summary` (BLK-013).
 *
 *  `AIAnalytics` showed an honest GAP state while nothing served it.
 *  `conversations` and `aiAgents` are real, so the aggregate is what was
 *  missing: message counts across every conversation is a cross-record sum and
 *  the list caps `pageSize` at 200 (§A10).
 *
 *  Neither collection is `writable` through the generic router, so there is no
 *  real write path to file a conversation with — and inventing one in a test
 *  would be testing a fixture rather than the endpoint. What is asserted
 *  instead is what must hold of *any* tenant's data: the parts add up to the
 *  totals, the month grouping cannot exceed the dated rows it comes from, and
 *  the three figures this endpoint cannot measure say so rather than reading
 *  zero. Plus the two properties that are the endpoint's own: who may read it,
 *  and that one tenant never sees another's.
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
  conversations: {
    total: number
    messages: number
    dated: number
    undated: number
    firstDate: string | null
    lastDate: string | null
  }
  byMonth: { month: string; conversations: number; messages: number }[]
  agents: {
    total: number
    tasks: number
    byStatus: { status: string; agents: number; tasks: number }[]
  }
  responseTimeTracked: boolean
  satisfactionTracked: boolean
  tokensAggregated: boolean
}

async function tokenFor(role: RoleId, sub: string, orgId: string = SEED.orgId): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  /* A token's branch has to belong to its own organization, or the claim names
   * a branch the tenant cannot see and the request is refused for the wrong
   * reason — which would make the isolation assertion below vacuous. */
  const branchId = orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId
  return new SignJWT({ role, org_id: orgId, branch_id: branchId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

function get(url: string, bearer: string) {
  return app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })
}

async function summary(bearer: string): Promise<Summary> {
  const response = await get('/ai/reports/usage-summary', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Summary
}

const OWNER = '01JAIUSAGEOWNER00000000001'
const ADVISOR = '01JAIUSAGEADVISOR000000001'
const TECH = '01JAIUSAGETECH0000000000001'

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

describe('AI usage summary', () => {
  it('counts the conversations the tenant holds, and splits dated from undated', async () => {
    const body = await summary(await tokenFor('owner', OWNER))

    expect(body.conversations.total).toBeGreaterThan(0)
    expect(body.conversations.messages).toBeGreaterThan(0)
    /* Every conversation is either dated or not; neither half may be lost. */
    expect(body.conversations.dated + body.conversations.undated).toBe(body.conversations.total)
    expect(body.conversations.undated).toBeGreaterThanOrEqual(0)
  })

  it('groups only the dated conversations by month, and loses none of them', async () => {
    const body = await summary(await tokenFor('owner', OWNER))

    const inMonths = body.byMonth.reduce((sum, m) => sum + m.conversations, 0)
    expect(inMonths).toBe(body.conversations.dated)
    /* The messages in the monthly split cannot exceed the tenant's total, and
     * equal it exactly when nothing is undated. */
    const monthlyMessages = body.byMonth.reduce((sum, m) => sum + m.messages, 0)
    expect(monthlyMessages).toBeLessThanOrEqual(body.conversations.messages)
    if (body.conversations.undated === 0) {
      expect(monthlyMessages).toBe(body.conversations.messages)
    }

    /* `YYYY-MM`, ascending, one row per month — so a chart reads left to right
     * without the client re-sorting or de-duplicating. */
    for (const month of body.byMonth) expect(month.month).toMatch(/^\d{4}-\d{2}$/)
    expect([...body.byMonth.map((m) => m.month)].sort()).toEqual(body.byMonth.map((m) => m.month))
    expect(new Set(body.byMonth.map((m) => m.month)).size).toBe(body.byMonth.length)

    /* The bounds come from the same column the grouping does. */
    if (body.conversations.dated > 0) {
      expect(body.conversations.firstDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(body.conversations.lastDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(body.conversations.firstDate! <= body.conversations.lastDate!).toBe(true)
      expect(body.byMonth[0]!.month).toBe(body.conversations.firstDate!.slice(0, 7))
      expect(body.byMonth.at(-1)!.month).toBe(body.conversations.lastDate!.slice(0, 7))
    }
  })

  it('rolls the agent roster up by status without dropping an agent or a task', async () => {
    const body = await summary(await tokenFor('owner', OWNER))

    expect(body.agents.total).toBeGreaterThan(0)
    expect(body.agents.byStatus.reduce((sum, s) => sum + s.agents, 0)).toBe(body.agents.total)
    expect(body.agents.byStatus.reduce((sum, s) => sum + s.tasks, 0)).toBe(body.agents.tasks)
    /* Statuses are read from the rows, not assumed, so each is non-empty and
     * appears once. */
    for (const status of body.agents.byStatus) expect(status.status.length).toBeGreaterThan(0)
    expect(new Set(body.agents.byStatus.map((s) => s.status)).size).toBe(body.agents.byStatus.length)
  })

  it('reports what it cannot measure as untracked rather than as zero', async () => {
    const body = await summary(await tokenFor('owner', OWNER))

    /* No column times a reply, nothing records a rating, and `tokens_label` is
     * a display string — so each is false, and a reader is never handed a 0
     * that looks like a measurement. */
    expect(body.responseTimeTracked).toBe(false)
    expect(body.satisfactionTracked).toBe(false)
    expect(body.tokensAggregated).toBe(false)
  })

  it('is gated on the ai module a role already holds, and refuses one that does not', async () => {
    /* `advisor` holds `ai: 'v'` and `technician` holds nothing (rbac.ts), so
     * this asserts the existing matrix rather than a new grant. */
    const advisor = await summary(await tokenFor('advisor', ADVISOR))
    expect(advisor.conversations.total).toBeGreaterThan(0)

    const refused = await get('/ai/reports/usage-summary', await tokenFor('technician', TECH))
    expect(refused.statusCode).toBe(403)
  })

  it('never counts another tenant\'s conversations', async () => {
    const other = await summary(await tokenFor('owner', OWNER, SEED.otherOrgId))

    expect(other.conversations.total).toBe(0)
    expect(other.conversations.messages).toBe(0)
    expect(other.byMonth).toEqual([])
    expect(other.agents.total).toBe(0)
  })
})
