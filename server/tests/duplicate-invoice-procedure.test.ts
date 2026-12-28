/** The read-only checks of `docs/finance/duplicate-invoice-correction.md`, run
 *  as printed there.
 *
 *  Invoice codes are per organization, and a role that bypasses row-level
 *  security sees all of them. So two organizations here hold the same two codes,
 *  and every row any query returns, as either role, has to belong to the one
 *  that was asked about. */
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'

const DOC = new URL('../../docs/finance/duplicate-invoice-correction.md', import.meta.url)
const block = /```sql\n([\s\S]*?)```/.exec(readFileSync(DOC, 'utf8'))![1]!
/** `psql` replaces `:'org'` with the quoted value; so does this. */
const statementsFor = (orgId: string) => block.replaceAll(":'org'", `'${orgId}'`)

type Rows = Record<string, unknown>[] & { command?: string }
const ORGS = [
  { orgId: SEED.orgId, branchId: SEED.mainBranchId },
  { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId },
]

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
  const admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  try {
    await admin`select set_config('app.scope', 'platform', false)`
    for (const { orgId, branchId } of ORGS) {
      const bearer = await harness.token('owner', { orgId, branchId })
      await admin`update organizations set vat_number = coalesce(vat_number, '300999999900003') where id = ${orgId}`
      const job = ulid()
      await admin`
        insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
        values (${job}, ${orgId}, ${branchId}, 'JC990001', 'Procedure Fixture', 'Toyota Hilux', 'general', 'in_progress', 'delivery')`
      const issued: string[] = []
      for (const code of ['INV-2026-0004', 'INV-2026-0005']) {
        await admin`update invoices set code = ${`${code}-SEED`} where org_id = ${orgId} and code = ${code}`
        const draft = await harness.app.inject({
          method: 'POST',
          url: '/api/v1/invoices',
          headers: { authorization: `Bearer ${bearer}` },
          payload: {
            customerName: 'Procedure Customer',
            dueDate: '2031-12-31',
            lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 100_00 }],
          },
        })
        expect(draft.statusCode, draft.body).toBe(201)
        const id = (draft.json() as { _id: string })._id
        await admin`
          update invoices set code = ${code}, job_card_id = ${job}, job_card_duplicate_of = ${issued[0] ?? null}
           where id = ${id}`
        const issue = await harness.app.inject({
          method: 'POST',
          url: `/api/v1/invoices/${id}/issue`,
          headers: { authorization: `Bearer ${bearer}` },
        })
        expect(issue.statusCode, issue.body).toBe(200)
        issued.push(id)
      }
    }
  } finally {
    await admin.end({ timeout: 5 })
  }
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const ROLES = ['DATABASE_URL', 'DATABASE_ADMIN_URL'] as const

describe.each(ROLES)('the procedure’s checks, connected with %s', (role) => {
  it.each(ORGS)('answer about organization $orgId and no other', async ({ orgId }) => {
    const db = postgres(harness.env[role] ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
    try {
      const results = (await db.unsafe(statementsFor(orgId))) as unknown as Rows[]
      const [, who, invoices, posted, against, balances, bank] = results.filter((r) => r.command === 'SELECT')

      expect(who).toHaveLength(1)
      expect(who![0]).toMatchObject({ org_id: orgId, read_only: 'on' })
      if (role === 'DATABASE_URL') expect(who![0]!.bypasses_rls).toBe(false)

      expect(invoices!.map((r) => [r.code, r.duplicate_of])).toEqual([
        ['INV-2026-0004', null],
        ['INV-2026-0005', 'INV-2026-0004'],
      ])
      const sum = (rows: Rows, column: string) => rows.reduce((total, r) => total + Number(r[column]), 0)
      expect(sum(posted!, 'debit_halalas')).toBe(115_00)
      expect(sum(posted!, 'credit_halalas')).toBe(115_00)
      expect(against).toHaveLength(0)
      expect(balances!.length).toBeGreaterThan(0)
      expect(new Set(balances!.map((r) => r.code)).size).toBe(balances!.length)
      for (const row of [...invoices!, ...posted!, ...balances!, ...bank!]) expect(row.org_id).toBe(orgId)
    } finally {
      await db.end({ timeout: 5 })
    }
  })
})
