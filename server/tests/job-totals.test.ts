/** FIX-009 · a job card's authoritative total (`GET /job-totals`).
 *
 *  The owner's definition (2026-12-19, `entities/job-total.ts`): the job's
 *  live invoices summed net of credit, else its most recently approved
 *  estimate, else no total at all. A total is served only from a document the
 *  caller may read, with its prices: QC holds neither grant and technician
 *  has estimate prices hidden (`FIELD_RULES`), so both get none; parts reads
 *  estimates but not invoices and sees only approved-estimate figures. Only
 *  documents of job cards the caller can read are counted, so an own-scoped
 *  technician never learns the total of a job they are not assigned to.
 *
 *  Covered here, against the database: each step of the definition and what
 *  it leaves out (cancelled, rejected and deleted invoices; unapproved and
 *  superseded estimates), the visibility rule per role, the portal refusal,
 *  another tenant's job card reading exactly like an unquoted one, and the
 *  query's validation.
 */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { readJobTotals } from '../src/modules/job-totals/job-totals.service'
import { insertUser, SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function inOrg<T>(orgId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(harness.handle.db, systemPrincipal(orgId, 'test'), fn)
}

const branchOf = (orgId: string) => (orgId === SEED.otherOrgId ? SEED.otherBranchId : SEED.mainBranchId)

async function job(orgId: string = SEED.orgId): Promise<string> {
  const id = ulid()
  await inOrg(orgId, (tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
      values (${id}, ${orgId}, ${branchOf(orgId)}, ${`JT-${id.slice(-8)}`}, 'FIX-009 Customer', 'Toyota Camry', 'general', 'in_progress', 'repair')
    `),
  )
  return id
}

interface InvoiceSeed {
  status: string
  total: number
  paid?: number
  credited?: number
  deleted?: boolean
  /** Set only on a duplicate that predates the one-live-invoice rule (migration 0184). */
  duplicateOf?: string
}

async function invoice(jobCardId: string, seed: InvoiceSeed, orgId: string = SEED.orgId): Promise<string> {
  const id = ulid()
  await inOrg(orgId, (tx) =>
    tx.execute(sql`
      insert into invoices (id, org_id, branch_id, code, customer_name, job_card_id, due_date, status,
                            subtotal_halalas, total_halalas, paid_halalas, credited_halalas, credit_applied_halalas, deleted_at,
                            job_card_duplicate_of)
      values (${id}, ${orgId}, ${branchOf(orgId)}, ${`JTI-${id.slice(-10)}`}, 'FIX-009 Customer', ${jobCardId}, '2026-12-31', ${seed.status},
              ${seed.total}, ${seed.total}, ${seed.paid ?? 0}, ${seed.credited ?? 0}, ${seed.credited ?? 0},
              ${seed.deleted ? sql`now()` : null}, ${seed.duplicateOf ?? null})
    `),
  )
  return id
}

async function estimate(
  jobCardId: string,
  status: string,
  total: number,
  approvedAt: string | null = null,
): Promise<void> {
  const id = ulid()
  await inOrg(SEED.orgId, (tx) =>
    tx.execute(sql`
      insert into estimates (id, org_id, branch_id, code, job_card_id, customer_name, vehicle_label, status,
                             subtotal_halalas, total_halalas, approved_at)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`JTE-${id.slice(-10)}`}, ${jobCardId}, 'FIX-009 Customer', 'Toyota Camry', ${status},
              ${total}, ${total}, ${approvedAt})
    `),
  )
}

async function totals(role: string, ids: readonly string[], orgId: string = SEED.orgId) {
  const res = await harness.app.inject({
    method: 'GET',
    url: `/api/v1/job-totals?ids=${ids.map(encodeURIComponent).join(',')}`,
    headers: { authorization: `Bearer ${await harness.token(role as never, { orgId })}` },
  })
  return { status: res.statusCode, body: res.json() as Record<string, unknown> & { totals: Array<Record<string, unknown>> } }
}

describe('FIX-009 · what a job costs', () => {
  it('sums the live invoices net of credit, and leaves out cancelled and deleted ones', async () => {
    const id = await job()
    /* Paid in part, the rest credited: paid + credit applied may not pass the total. */
    const kept = await invoice(id, { status: 'paid', total: 5_000, paid: 4_000, credited: 1_000 })
    /* Since 0184 a job card holds one live invoice. A second one can only be an
     * issued duplicate from before that rule, flagged by the migration: it is a
     * real tax document until finance credits it, so the job's cost includes it. */
    await invoice(id, { status: 'issued', total: 10_000, duplicateOf: kept })
    await invoice(id, { status: 'cancelled', total: 99_900 })
    await invoice(id, { status: 'draft', total: 77_700, deleted: true })

    const { status, body } = await totals('owner', [id])
    expect(status).toBe(200)
    expect(body.totals).toEqual([{ jobCardId: id, source: 'invoice', totalHalalas: 14_000, documentCount: 2 }])
  })

  it('leaves out a ZATCA-rejected invoice, so the approved estimate shows', async () => {
    const id = await job()
    await estimate(id, 'approved', 12_000, '2026-12-01T10:00:00Z')
    await invoice(id, { status: 'rejected', total: 88_800 })
    const { body } = await totals('owner', [id])
    expect(body.totals).toEqual([{ jobCardId: id, source: 'estimate', totalHalalas: 12_000, documentCount: 1 }])
  })

  it('takes the invoice over an approved estimate', async () => {
    const id = await job()
    await estimate(id, 'approved', 30_000, '2026-12-01T10:00:00Z')
    await invoice(id, { status: 'draft', total: 31_500 })

    const { body } = await totals('owner', [id])
    expect(body.totals).toEqual([{ jobCardId: id, source: 'invoice', totalHalalas: 31_500, documentCount: 1 }])
  })

  it('falls back to the most recently approved estimate, ignoring unapproved ones', async () => {
    const id = await job()
    await estimate(id, 'approved', 20_000, '2026-11-01T10:00:00Z')
    await estimate(id, 'approved', 24_000, '2026-12-01T10:00:00Z')
    await estimate(id, 'sent', 90_000)
    await estimate(id, 'rejected', 80_000)
    /* A cancelled invoice bills nothing, so it does not displace the estimate. */
    await invoice(id, { status: 'cancelled', total: 70_000 })

    const { body } = await totals('owner', [id])
    expect(body.totals).toEqual([{ jobCardId: id, source: 'estimate', totalHalalas: 24_000, documentCount: 1 }])
  })

  it('counts a fully credited invoice as zero, and it still hides the estimate behind it', async () => {
    const id = await job()
    await estimate(id, 'approved', 6_000, '2026-12-05T10:00:00Z')
    await invoice(id, { status: 'credited', total: 6_000, credited: 6_000 })
    const { body } = await totals('owner', [id])
    expect(body.totals).toEqual([{ jobCardId: id, source: 'invoice', totalHalalas: 0, documentCount: 1 }])
  })

  it('breaks a tie between approvals on the same instant by the later estimate', async () => {
    const id = await job()
    await estimate(id, 'approved', 7_000, '2026-12-06T10:00:00Z')
    await new Promise((resolve) => setTimeout(resolve, 5))
    await estimate(id, 'approved', 7_500, '2026-12-06T10:00:00Z')
    const { body } = await totals('owner', [id])
    expect(body.totals).toEqual([{ jobCardId: id, source: 'estimate', totalHalalas: 7_500, documentCount: 1 }])
  })

  it('gives no total — not a zero — to a job with no invoice and no approved estimate', async () => {
    const bare = await job()
    const quotedOnly = await job()
    await estimate(quotedOnly, 'sent', 12_000)

    const { body } = await totals('owner', [bare, quotedOnly])
    expect(body).toEqual({ invoicesVisible: true, estimatesVisible: true, totals: [] })
  })

  it('answers in the order asked, one entry per job with a total', async () => {
    const first = await job()
    const second = await job()
    const third = await job()
    await invoice(third, { status: 'draft', total: 300 })
    await invoice(first, { status: 'draft', total: 100 })

    const { body } = await totals('owner', [third, second, first, third])
    expect(body.totals.map((entry) => entry.jobCardId)).toEqual([third, first])
  })
})

describe('FIX-009 · who sees a total', () => {
  let invoiced: string
  let estimated: string

  beforeAll(async () => {
    invoiced = await job()
    await estimate(invoiced, 'approved', 40_000, '2026-12-02T10:00:00Z')
    await invoice(invoiced, { status: 'draft', total: 42_000 })
    estimated = await job()
    await estimate(estimated, 'approved', 15_000, '2026-12-03T10:00:00Z')
  })

  it.each(['qc', 'technician'])('%s is told no money', async (role) => {
    const { status, body } = await totals(role, [invoiced, estimated])
    expect(status).toBe(200)
    expect(body).toEqual({ invoicesVisible: false, estimatesVisible: false, totals: [] })
  })

  it('parts reads estimates but not invoices, so an invoiced job shows its approved estimate', async () => {
    const { body } = await totals('parts', [invoiced, estimated])
    expect(body.invoicesVisible).toBe(false)
    expect(body.estimatesVisible).toBe(true)
    expect(body.totals).toEqual([
      { jobCardId: invoiced, source: 'estimate', totalHalalas: 40_000, documentCount: 1 },
      { jobCardId: estimated, source: 'estimate', totalHalalas: 15_000, documentCount: 1 },
    ])
  })

  it.each(['accountant', 'advisor', 'manager'])('%s sees the invoice and the estimate', async (role) => {
    const { body } = await totals(role, [invoiced, estimated])
    expect(body.totals.map((entry) => [entry.source, entry.totalHalalas])).toEqual([
      ['invoice', 42_000],
      ['estimate', 15_000],
    ])
  })

  it.each(['customer', 'superadmin'])('refuses a %s login: this is one workshop’s list', async (role) => {
    const { status } = await totals(role, [invoiced])
    expect(status).toBe(403)
  })

  it('counts only documents of job cards an own-scoped caller is assigned to', async () => {
    const TECH = '01JFIX009TOTALSTECH000001'
    const techRowId = ulid()
    const mine = await job()
    const theirs = await job()
    await inOrg(SEED.orgId, async (tx) => {
      await insertUser(tx, { id: TECH, name: 'FIX-009 Technician' })
      await tx.execute(sql`
        insert into technicians (id, org_id, branch_id, name, user_id)
        values (${techRowId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'FIX-009 Technician', ${TECH})
      `)
      await tx.execute(sql`update job_cards set assigned_tech_id = ${techRowId} where id = ${mine}`)
    })
    await invoice(mine, { status: 'draft', total: 1_000 })
    await invoice(theirs, { status: 'draft', total: 2_000 })
    await estimate(theirs, 'approved', 3_000, '2026-12-04T10:00:00Z')

    /* Straight at the service, as an own-scoped caller granted both reads —
     * an access model can grant them even though the default matrix does not. */
    const own = { userId: TECH, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'technician' as const, scope: 'own' as const }
    const result = await withTenant(harness.handle.db, own, (tx) =>
      readJobTotals(tx, [mine, theirs], { invoicesVisible: true, estimatesVisible: true }),
    )
    expect(result.totals).toEqual([{ jobCardId: mine, source: 'invoice', totalHalalas: 1_000, documentCount: 1 }])
  })

  it('counts nothing for a deleted job card', async () => {
    const id = await job()
    await invoice(id, { status: 'draft', total: 9_000 })
    await inOrg(SEED.orgId, (tx) => tx.execute(sql`update job_cards set deleted_at = now() where id = ${id}`))
    const { body } = await totals('owner', [id])
    expect(body.totals).toEqual([])
  })

  it('reads another tenant’s job card exactly like an unquoted one', async () => {
    const foreign = await job(SEED.otherOrgId)
    await invoice(foreign, { status: 'draft', total: 55_500 }, SEED.otherOrgId)

    const ours = await totals('owner', [foreign])
    expect(ours.status).toBe(200)
    expect(ours.body.totals).toEqual([])

    const theirs = await totals('owner', [foreign], SEED.otherOrgId)
    expect(theirs.body.totals).toEqual([{ jobCardId: foreign, source: 'invoice', totalHalalas: 55_500, documentCount: 1 }])
  })
})

describe('FIX-009 · the query', () => {
  it.each([
    ['no ids', '/api/v1/job-totals'],
    ['an empty list', '/api/v1/job-totals?ids=,'],
    ['a malformed id', '/api/v1/job-totals?ids=abc,..%2Fx'],
    ['too many ids', `/api/v1/job-totals?ids=${Array.from({ length: 101 }, (_, i) => `j${i}`).join(',')}`],
  ])('refuses %s with a 400', async (_label, url) => {
    const res = await harness.app.inject({
      method: 'GET',
      url,
      headers: { authorization: `Bearer ${await harness.token('owner')}` },
    })
    expect(res.statusCode).toBe(400)
  })
})
