/** Document numbering and the invoice hash chain are the organization's, not
 *  the branch's — and they hold under concurrency (S2-T1..T4, drizzle/0029).
 *
 *  Before 0029 every code was `count(*) + 1` under RLS. A branch-scoped caller
 *  counted only its own branch's rows while the unique index is
 *  `(org_id, code)`, so branch 2 reissued branch 1's numbers and got a 409;
 *  concurrent requests raced on the same count; and the yearly formats never
 *  reset. The issue path read the previous invoice hash unlocked and under the
 *  same branch narrowing, so the ZATCA chain forked per branch and under load.
 *
 *  These cases are written from the side of the two branch managers working at
 *  once: every code distinct and consecutive, no 409, and one linear chain.
 */
import { createHash } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { withTenant, type Principal } from '../src/db/tenant'
import { nextCode } from '../src/routes/invoices'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let mA: string // manager, main branch (scope: branch)
let mB: string // manager, second branch (scope: branch)

const YEAR = new Date().getUTCFullYear()

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

/** The SQLSTATE of a driver error, wherever the driver put it — drizzle wraps
 *  the `PostgresError` in a `DrizzleQueryError` and hangs it off `.cause`
 *  (same helper as db-invariants.test.ts). */
function pgCode(error: unknown): string | undefined {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    const candidate = current as { code?: unknown; cause?: unknown }
    if (typeof candidate.code === 'string') return candidate.code
    current = candidate.cause
  }
  return undefined
}

async function rejection(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise
  } catch (error) {
    return pgCode(error) ?? 'unknown'
  }
  return undefined
}

let counter = 0
function createInvoice(token: string) {
  counter += 1
  return harness.app.inject({
    method: 'POST',
    url: '/api/v1/invoices',
    ...json(token, {
      customerName: `Numbering Customer ${counter}`,
      dueDate: '2026-12-31',
      lines: [{ description: 'Diagnostics', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
    }),
  })
}

function issueInvoice(token: string, id: string) {
  return harness.app.inject({ method: 'POST', url: `/api/v1/invoices/${id}/issue`, ...json(token, {}) })
}

/** The numeric suffix of a yearly code, asserting its shape on the way. */
function suffixOf(code: string, prefix: string): number {
  const match = new RegExp(`^${prefix}-${YEAR}-(\\d{4,})$`).exec(code)
  expect(match, code).not.toBeNull()
  return Number(match![1])
}

async function created(token: string): Promise<{ _id: string; id: string }> {
  const response = await createInvoice(token)
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as { _id: string; id: string }
}

async function chainRow(orgId: string): Promise<{ lastValue: number; chainHash: string | null } | null> {
  return withAuthPlane(harness.handle.db, async (tx) => {
    const rows = (await tx.execute(sql`
      select last_value, chain_hash from document_sequences
       where org_id = ${orgId} and doc_type = 'INV-CHAIN' and period = 0`)) as unknown as Array<{
      last_value: string | number
      chain_hash: string | null
    }>
    const row = rows[0]
    return row ? { lastValue: Number(row.last_value), chainHash: row.chain_hash } : null
  })
}

const managerA: Principal = {
  userId: '01JUSERNUMBERINGMANAGERA01',
  orgId: SEED.orgId,
  branchId: SEED.mainBranchId,
  role: 'manager',
  scope: 'branch',
}
const managerB: Principal = { ...managerA, userId: '01JUSERNUMBERINGMANAGERB01', branchId: SEED.secondBranchId }

beforeAll(async () => {
  harness = await startHarness()
  mA = await harness.token('manager', { sub: managerA.userId })
  mB = await harness.token('manager', { sub: managerB.userId, branchId: SEED.secondBranchId })
  /* No chart-of-accounts fixture here any more: the seed writes the CoA at
   * org level (0034, DEF-005), so a branch-2 manager issues as-is. */
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('document codes are numbered per organization, not per branch', () => {
  it('continues from the highest seeded code instead of reissuing it', async () => {
    /* The seed's highest invoice is INV-2026-0142, and seedAll ends with
     * document_sequences_resync(), so the first allocation of 2026 is 0143.
     * In any other year the yearly series starts at 0001. */
    const first = await created(mA)
    expect(suffixOf(first.id, 'INV')).toBe(YEAR === 2026 ? 143 : 1)

    /* A code written outside the generator (an import, a hand fix) is picked
     * up by a resync and the series continues above it. */
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`
        insert into invoices (id, org_id, branch_id, code, customer_name, due_date, status,
                              subtotal_halalas, tax_halalas, total_halalas)
        values ('01TESTNUMBERINGRAWINV0900', ${SEED.orgId}, ${SEED.mainBranchId},
                ${`INV-${YEAR}-0900`}, 'Imported', '2026-12-31', 'draft', 0, 0, 0)`)
      await tx.execute(sql`select document_sequences_resync()`)
    })
    const next = await created(mB)
    expect(suffixOf(next.id, 'INV')).toBe(901)
  })

  it('numbers the flat series (EST, REQ, PO) above the seeded codes', async () => {
    const estimate = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/estimates',
      ...json(mB, {
        customerName: 'Numbering Estimate',
        vehicleLabel: 'Toyota Camry 2022',
        lines: [{ description: 'Brake inspection', kind: 'labour', qty: 1, unitPriceHalalas: 5_000 }],
      }),
    })
    expect(estimate.statusCode, estimate.body).toBe(201)
    /* Seeded estimates run to EST-0231; a branch-2 manager's first estimate
     * continues above them rather than counting its own branch's rows. */
    const code = (estimate.json() as { id: string }).id
    expect(code).toMatch(/^EST-\d{4,}$/)
    expect(Number(code.slice(4))).toBeGreaterThan(231)

    const rows = await withAuthPlane(harness.handle.db, async (tx) => {
      return (await tx.execute(sql`
        select doc_type, last_value from document_sequences
         where org_id = ${SEED.orgId} and doc_type in ('REQ', 'PO', 'INS-CLM', 'NWM', 'NRQ', 'NQT', 'NOR')
         order by doc_type`)) as unknown as Array<{ doc_type: string; last_value: string | number }>
    })
    const byType = Object.fromEntries(rows.map((r) => [r.doc_type, Number(r.last_value)]))
    /* Seeded REQ-0001, PO-0001, INS-CLM-0002, NWM-0003, NRQ-0004, NQT-0003,
     * NOR-0003: each counter sits at (at least) its seeded maximum, so the
     * next generated code cannot collide with one. */
    expect(byType.REQ).toBeGreaterThanOrEqual(1)
    expect(byType.PO).toBeGreaterThanOrEqual(1)
    expect(byType['INS-CLM']).toBeGreaterThanOrEqual(2)
    expect(byType.NWM).toBeGreaterThanOrEqual(3)
    expect(byType.NRQ).toBeGreaterThanOrEqual(4)
    expect(byType.NQT).toBeGreaterThanOrEqual(3)
    expect(byType.NOR).toBeGreaterThanOrEqual(3)
  })

  it('gives two branches of one org distinct, consecutive invoice codes (no 409)', async () => {
    /* Under the old count(*) numbering this is a 409 by the ninth create: the
     * main-branch manager counts the main branch's rows, the branch-2 manager
     * counts only branch 2's, and the two counts walk into each other against
     * the org-wide (org_id, code) index. */
    const codes: string[] = []
    codes.push((await created(mA)).id)
    for (let i = 0; i < 9; i += 1) codes.push((await created(mB)).id)

    const numbers = codes.map((c) => suffixOf(c, 'INV'))
    expect(new Set(codes).size).toBe(codes.length)
    for (let i = 1; i < numbers.length; i += 1) expect(numbers[i]).toBe(numbers[i - 1] + 1)
  })

  it('keeps every code distinct under parallel creates from two branches', async () => {
    const N = 10
    const responses = await Promise.all(
      Array.from({ length: N }, (_, i) => createInvoice(i % 2 === 0 ? mA : mB)),
    )
    for (const r of responses) expect(r.statusCode, r.body).toBe(201)

    const numbers = responses.map((r) => suffixOf((r.json() as { id: string }).id, 'INV'))
    expect(new Set(numbers).size).toBe(N)
    /* Gapless among the committed: nothing else allocated INV meanwhile. */
    expect(Math.max(...numbers) - Math.min(...numbers)).toBe(N - 1)
  })
})

describe('journal entries and the invoice hash chain under parallel issue', () => {
  const N = 10
  let drafts: Array<{ id: string; token: string }> = []
  let head0: string | null = null
  let chainBefore = 0

  beforeAll(async () => {
    drafts = []
    for (let i = 0; i < N; i += 1) {
      const token = i % 2 === 0 ? mA : mB
      drafts.push({ id: (await created(token))._id, token })
    }
    const before = await chainRow(SEED.orgId)
    head0 = before?.chainHash ?? null
    chainBefore = before?.lastValue ?? 0

    const responses = await Promise.all(drafts.map((d) => issueInvoice(d.token, d.id)))
    for (const r of responses) expect(r.statusCode, r.body).toBe(200)
  })

  /* Finance F1-03: postings are numbered per journal and year from
   * `journal_sequences` (`INV/2026/00001`), no longer from the JE counter. */
  it('numbers the parallel postings with distinct, consecutive INV journal codes', async () => {
    const ids = drafts.map((d) => d.id)
    const rows = await withAuthPlane(harness.handle.db, async (tx) => {
      return (await tx.execute(sql`
        select code from journal_entries
         where org_id = ${SEED.orgId} and source = 'invoice'
           and source_id in ${sql.raw(`(${ids.map((id) => `'${id}'`).join(',')})`)}`)) as unknown as Array<{
        code: string
      }>
    })
    expect(rows).toHaveLength(N)
    const numbers = rows.map((r) => {
      const match = new RegExp(`^INV/${YEAR}/(\\d{5,})$`).exec(r.code)
      expect(match, r.code).not.toBeNull()
      return Number(match![1])
    })
    expect(new Set(numbers).size).toBe(N)
    expect(Math.max(...numbers) - Math.min(...numbers)).toBe(N - 1)
  })

  it('forms one linear, verifiable chain across both branches', async () => {
    const ids = drafts.map((d) => d.id)
    const rows = await withAuthPlane(harness.handle.db, async (tx) => {
      return (await tx.execute(sql`
        select id, code, customer_name, total_halalas, tax_halalas, hash_prev, hash_self
          from invoices
         where id in ${sql.raw(`(${ids.map((id) => `'${id}'`).join(',')})`)}`)) as unknown as Array<{
        id: string
        code: string
        customer_name: string
        total_halalas: string | number
        tax_halalas: string | number
        hash_prev: string | null
        hash_self: string | null
      }>
    })
    expect(rows).toHaveLength(N)

    /* Integrity: the same formula as invoiceHash() in routes/invoices.ts,
     * duplicated on purpose so the test does not trust the code it checks. */
    for (const r of rows) {
      const expected = createHash('sha256')
        .update(
          [r.hash_prev ?? '', r.id, r.code, r.customer_name, Number(r.total_halalas), Number(r.tax_halalas)].join('|'),
        )
        .digest('hex')
      expect(r.hash_self).toBe(expected)
    }

    /* No two invoices share a parent — the fork the old unlocked,
     * branch-narrowed read produced. */
    const parents = rows.map((r) => r.hash_prev)
    expect(new Set(parents).size).toBe(N)

    /* Exactly one hangs off the pre-existing head, and walking from it visits
     * every invoice once: a single line, not a tree. */
    expect(rows.filter((r) => (r.hash_prev ?? null) === head0)).toHaveLength(1)
    const byParent = new Map(rows.map((r) => [r.hash_prev ?? null, r]))
    let cursor: string | null = head0
    const visited: string[] = []
    for (let i = 0; i < N; i += 1) {
      const next = byParent.get(cursor)
      expect(next, `chain breaks after ${visited.length} links`).toBeDefined()
      visited.push(next!.id)
      cursor = next!.hash_self
    }
    expect(new Set(visited).size).toBe(N)

    const after = await chainRow(SEED.orgId)
    expect(after?.chainHash).toBe(cursor)
    expect(after?.lastValue).toBe(chainBefore + N)
  })

  it('lets only one of two simultaneous issues of the same invoice through', async () => {
    const draft = await created(mB)
    const before = await chainRow(SEED.orgId)

    const statuses = (await Promise.all([issueInvoice(mB, draft._id), issueInvoice(mB, draft._id)]))
      .map((r) => r.statusCode)
      .sort()
    expect(statuses).toEqual([200, 409])

    const after = await chainRow(SEED.orgId)
    expect(after?.lastValue).toBe((before?.lastValue ?? 0) + 1)
    const [row] = await withAuthPlane(harness.handle.db, async (tx) => {
      return (await tx.execute(
        sql`select hash_prev, hash_self from invoices where id = ${draft._id}`,
      )) as unknown as Array<{ hash_prev: string | null; hash_self: string }>
    })
    expect(row!.hash_prev ?? null).toBe(before?.chainHash ?? null)
    expect(after?.chainHash).toBe(row!.hash_self)
  })

  it('does not advance the chain when the issue is refused', async () => {
    /* SEED.otherOrgId has no VAT number, so issuing is refused (422) after the
     * chain row was taken. The rollback has to take the row with it. */
    const owner = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const draft = await created(owner)
    const refused = await issueInvoice(owner, draft._id)
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json().error.code).toBe('rule_violated')
    expect(await chainRow(SEED.otherOrgId)).toBeNull()
  })
})

describe('yearly reset and rollback', () => {
  it('restarts the yearly series at 0001 and returns a rolled-back number', async () => {
    const sentinel = new Error('rollback')
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2031-01-01T00:00:05Z') })
    try {
      const firstRun: string[] = []
      await expect(
        withTenant(harness.handle.db, managerB, async (tx) => {
          firstRun.push(await nextCode(tx, 'INV'))
          firstRun.push(await nextCode(tx, 'INV'))
          throw sentinel
        }),
      ).rejects.toBe(sentinel)
      expect(firstRun).toEqual(['INV-2031-0001', 'INV-2031-0002'])

      /* Rolled back, so the numbers were never spent: gapless. */
      let again = ''
      await expect(
        withTenant(harness.handle.db, managerA, async (tx) => {
          again = await nextCode(tx, 'INV')
          throw sentinel
        }),
      ).rejects.toBe(sentinel)
      expect(again).toBe('INV-2031-0001')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('document_sequences guards', () => {
  it('refuses to move a counter backwards', async () => {
    const code = await rejection(
      withAuthPlane(harness.handle.db, async (tx) => {
        await tx.execute(sql`
          update document_sequences set last_value = 0
           where org_id = ${SEED.orgId} and doc_type = 'INV' and period = ${YEAR}`)
      }),
    )
    expect(code).toBe('23514')
  })

  it('refuses to clear the chain head', async () => {
    const code = await rejection(
      withAuthPlane(harness.handle.db, async (tx) => {
        await tx.execute(sql`
          update document_sequences set chain_hash = null
           where org_id = ${SEED.orgId} and doc_type = 'INV-CHAIN' and period = 0`)
      }),
    )
    expect(code).toBe('23514')
  })

  it('refuses to delete a counter', async () => {
    const code = await rejection(
      withAuthPlane(harness.handle.db, async (tx) => {
        await tx.execute(sql`delete from document_sequences where org_id = ${SEED.orgId}`)
      }),
    )
    expect(code).toBe('42501')
  })

  it('refuses a resync outside the platform scope', async () => {
    const code = await rejection(
      withTenant(harness.handle.db, managerA, async (tx) => {
        await tx.execute(sql`select document_sequences_resync()`)
      }),
    )
    expect(code).toBe('42501')
  })

  it('is org-wide inside the tenant and invisible across tenants', async () => {
    const neighbour: Principal = {
      userId: '01JUSERNUMBERINGNEIGHBOUR1',
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      role: 'owner',
      scope: 'all',
    }
    const foreign = await withTenant(harness.handle.db, neighbour, async (tx) => {
      return (await tx.execute(
        sql`select 1 from document_sequences where org_id = ${SEED.orgId}`,
      )) as unknown as unknown[]
    })
    expect(foreign).toHaveLength(0)

    /* A branch-2 manager sees the org's counters — including the ones only
     * the main branch ever advanced — because the table is not
     * branch-narrowed. That is the design, not a leak. */
    const own = await withTenant(harness.handle.db, managerB, async (tx) => {
      return (await tx.execute(sql`
        select doc_type from document_sequences
         where org_id = ${SEED.orgId} and doc_type in ('INV', 'INV-CHAIN')`)) as unknown as Array<{
        doc_type: string
      }>
    })
    expect(new Set(own.map((r) => r.doc_type))).toEqual(new Set(['INV', 'INV-CHAIN']))
    /* The journal counters (finance F1-03) are org-wide the same way. */
    const journalCounters = await withTenant(harness.handle.db, managerB, async (tx) => {
      return (await tx.execute(sql`
        select j.code from journal_sequences s join account_journals j on j.id = s.journal_id
         where s.org_id = ${SEED.orgId}`)) as unknown as Array<{ code: string }>
    })
    expect(journalCounters.map((r) => r.code)).toContain('INV')

    /* A self-scoped principal is refused by r_self on every counter except
     * `INS-INC`, the one series a portal customer advances when filing an
     * incident (drizzle/0063_ns7_portal_incident_filing). */
    const customer: Principal = { ...managerA, role: 'customer', scope: 'self', customerId: null }
    const portal = await withTenant(harness.handle.db, customer, async (tx) => {
      return (await tx.execute(sql`select doc_type from document_sequences`)) as unknown as Array<{
        doc_type: string
      }>
    })
    expect(portal.filter((r) => r.doc_type !== 'INS-INC')).toHaveLength(0)
  })
})
