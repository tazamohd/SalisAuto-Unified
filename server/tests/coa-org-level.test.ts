/** The chart of accounts is the organisation's, not a branch's (DEF-005, 0034).
 *
 *  The seed used to stamp every chart_of_accounts row with the main branch.
 *  chart_of_accounts carries the restrictive r_branch policy, so a manager of
 *  the second branch could not see account 1100 and postJournalEntry refused
 *  their invoice issue and every payment. document-numbering.test.ts carried a
 *  fixture that lifted the rows to org level so it could exercise branch 2 at
 *  all; that fixture is gone, and this file is the proof it is no longer
 *  needed:
 *
 *    - every seeded account is org-level (branch_id NULL);
 *    - a branch-2 manager reads account 1100, and creates, issues and settles
 *      an invoice end to end, with the ledger lines carrying branch 2;
 *    - the database refuses a branch-stamped account, even under the platform
 *      scope, so the defect cannot be re-seeded;
 *    - org isolation is untouched: another org's manager sees none of it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let branch2Manager: string
let otherOrgManager: string

const MANAGER_B2 = '01JUSERCOAORGLEVELMANAGER2'

function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown, key?: string) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(key ? { 'idempotency-key': key } : {}),
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

/** SQLSTATE through drizzle's `DrizzleQueryError` → `.cause` wrapping. */
function pgCode(error: unknown): string | undefined {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    const candidate = current as { code?: unknown; cause?: unknown }
    if (typeof candidate.code === 'string') return candidate.code
    current = candidate.cause
  }
  return undefined
}

async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(query)) as unknown as T[])
}

beforeAll(async () => {
  harness = await startHarness()
  branch2Manager = await harness.token('manager', { sub: MANAGER_B2, branchId: SEED.secondBranchId })
  otherOrgManager = await harness.token('manager', {
    sub: '01JUSERCOAORGLEVELOTHERORG1',
    orgId: SEED.otherOrgId,
    branchId: SEED.otherBranchId,
  })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('DEF-005: the chart of accounts is org-level', () => {
  it('seeds every account with branch_id NULL', async () => {
    const [counts] = await rows<{ total: number; stamped: number }>(sql`
      select count(*)::int as total, count(branch_id)::int as stamped
        from chart_of_accounts where org_id = ${SEED.orgId}`)
    /* Non-vacuous: the seed has a chart, and none of it is branch-owned. */
    expect(counts!.total).toBeGreaterThan(0)
    expect(counts!.stamped).toBe(0)
  })

  it('lets a second-branch manager read account 1100', async () => {
    const response = await call('GET', '/accounting/coa/1100', branch2Manager)
    expect(response.statusCode, response.body).toBe(200)
    expect((response.json() as { code: string }).code).toBe('1100')
  })

  it('lets a second-branch manager issue and settle an invoice, posting under branch 2', async () => {
    const created = await call('POST', '/invoices', branch2Manager, {
      customerName: 'Branch Two Walk-in',
      dueDate: '2026-12-31',
      lines: [{ description: 'Diagnostics', kind: 'labour', qty: 1, unitPriceHalalas: 25_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as { _id: string; branchId?: string }

    const issued = await call('POST', `/invoices/${invoice._id}/issue`, branch2Manager, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const issuedBody = issued.json() as { status: string; totalHalalas: number }
    expect(issuedBody.status).toBe('unpaid')
    expect(issuedBody.totalHalalas).toBeGreaterThan(0)

    const paid = await call(
      'POST',
      `/invoices/${invoice._id}/payments`,
      branch2Manager,
      { amountHalalas: issuedBody.totalHalalas, method: 'Cash' },
      `coa-b2-${ulid()}`,
    )
    expect(paid.statusCode, paid.body).toBe(201)
    const settled = paid.json() as { invoice: { status: string; paidHalalas: number } }
    expect(settled.invoice.status).toBe('paid')
    expect(settled.invoice.paidHalalas).toBe(issuedBody.totalHalalas)

    /* Both postings (the issue's receivable and the payment's cash) landed on
     * branch 2's lines, against the org's accounts, and each entry balances. */
    const lines = await rows<{ source: string; branch_id: string | null; d: string; c: string }>(sql`
      select e.source, l.branch_id,
             sum(l.debit_halalas)::bigint as d, sum(l.credit_halalas)::bigint as c
        from journal_entries e
        join journal_lines l on l.journal_entry_id = e.id and l.org_id = e.org_id
       where e.org_id = ${SEED.orgId}
         and (e.source_id = ${invoice._id}
              or e.source_id in (select id from payments where invoice_id = ${invoice._id}))
       group by e.id, e.source, l.branch_id`)
    expect(lines.length).toBeGreaterThanOrEqual(2)
    for (const line of lines) {
      expect(line.branch_id).toBe(SEED.secondBranchId)
      expect(Number(line.d)).toBe(Number(line.c))
    }
  })

  it('refuses a branch-stamped account even under the platform scope', async () => {
    let code: string | undefined
    try {
      await withAuthPlane(harness.handle.db, async (tx) => {
        await tx.execute(sql`
          insert into chart_of_accounts (id, org_id, branch_id, code, name, type, created_by, updated_by)
          values (${ulid()}, ${SEED.orgId}, ${SEED.secondBranchId}, '9999', 'Branch-owned', 'Assets',
                  ${SEED.systemUserId}, ${SEED.systemUserId})`)
      })
    } catch (error) {
      code = pgCode(error) ?? 'unknown'
    }
    expect(code).toBe('23514') // check_violation: chart_of_accounts_org_level
  })

  it('keeps org isolation: another org sees none of this chart', async () => {
    const response = await call('GET', '/accounting/coa/1100', otherOrgManager)
    /* 404, never 403 — and the list shows none of this org's accounts. */
    expect(response.statusCode).toBe(404)
    const list = await call('GET', '/accounting/coa?pageSize=200', otherOrgManager)
    expect(list.statusCode, list.body).toBe(200)
    const listed = list.json() as { rows: Array<{ _orgId?: string; orgId?: string }>; page: { total: number } }
    expect(listed.page.total).toBe(0)
  })
})
