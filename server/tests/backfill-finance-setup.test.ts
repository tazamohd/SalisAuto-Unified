/** Finance F1-02 — the backfill gives an organization with no chart the
 *  template, changes nothing on a second run, and leaves an account the
 *  organization already has exactly as it was. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { ACCOUNT_ROLE_VALUES } from '@salis/contract'
import { SA_GARAGE_ACCOUNTS, SA_GARAGE_GROUPS, SA_GARAGE_JOURNALS, SA_GARAGE_PAYMENT_METHOD_LINES, SA_GARAGE_PAYMENT_TERMS, SA_GARAGE_TAXES } from '../src/accounting/templates/sa-garage'
import { backfillFinanceSetup } from '../scripts/backfill-finance-setup'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase } from './harness'

let env: Env
let admin: DbHandle

/** Counts one organization's chart and groups, as that organization. */
async function counts(orgId: string): Promise<{ accounts: number; groups: number }> {
  return admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true)`)
    const [a] = (await tx.execute(sql`select count(*)::int as n from chart_of_accounts where org_id = ${orgId}`)) as unknown as { n: number }[]
    const [g] = (await tx.execute(sql`select count(*)::int as n from account_groups where org_id = ${orgId}`)) as unknown as { n: number }[]
    return { accounts: a!.n, groups: g!.n }
  })
}

async function insertOrg(name: string): Promise<string> {
  const id = ulid()
  await admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status) values (${id}, ${name}, ${`backfill-${id.toLowerCase()}`}, 'garage', 'starter', 'active')`)
  })
  return id
}

beforeAll(async () => {
  env = await resetDatabase()
  admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 2)
}, 120_000)

afterAll(async () => {
  await admin?.close()
})

describe('backfillFinanceSetup', () => {
  it('seeds an organization that has no accounts, then changes nothing on a second run', async () => {
    const orgId = await insertOrg('Bare Garage')
    expect(await counts(orgId)).toEqual({ accounts: 0, groups: 0 })

    const first = await backfillFinanceSetup(admin.db)
    const line = first.lines.find((l) => l.orgId === orgId)
    expect(line).toMatchObject({ groupsCreated: SA_GARAGE_GROUPS.length, accountsCreated: SA_GARAGE_ACCOUNTS.length })
    expect(await counts(orgId)).toEqual({ accounts: SA_GARAGE_ACCOUNTS.length, groups: SA_GARAGE_GROUPS.length })

    const second = await backfillFinanceSetup(admin.db)
    expect(second.groupsCreated).toBe(0)
    expect(second.accountsCreated).toBe(0)
    expect(second.journalsCreated).toBe(0)
    expect(second.rolesMapped).toBe(0)
    expect(second.paymentTermsCreated).toBe(0)
    expect(second.failed).toBe(0)
    expect(await counts(orgId)).toEqual({ accounts: SA_GARAGE_ACCOUNTS.length, groups: SA_GARAGE_GROUPS.length })
  })

  it('keeps an account the organization already has, and prints one line per organization', async () => {
    const orgId = await insertOrg('Own Chart Garage')
    await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true)`)
      await tx.execute(sql`insert into chart_of_accounts (id, org_id, branch_id, code, name, type, account_type) values (${ulid()}, ${orgId}, null, '1100', 'Our Own Debtors', 'Assets', 'asset_receivable')`)
    })

    const lines: string[] = []
    const summary = await backfillFinanceSetup(admin.db, (l) => lines.push(l))
    const line = summary.lines.find((l) => l.orgId === orgId)
    expect(line?.accountsCreated).toBe(SA_GARAGE_ACCOUNTS.length - 1)
    /* No branch, so no cash journal: the five org-level journals (F1-03), and
     * every role the template maps. */
    const orgJournals = SA_GARAGE_JOURNALS.filter((j) => !j.perBranch).length
    /* F1-07: the method lines of those journals (the cash box's need a branch). */
    const cashCodes = new Set(SA_GARAGE_JOURNALS.filter((j) => j.perBranch).map((j) => j.code))
    const orgMethodLines = SA_GARAGE_PAYMENT_METHOD_LINES.filter((l) => !cashCodes.has(l.journalCode)).length
    expect(lines).toContain(
      `org ${orgId} Own Chart Garage: +${SA_GARAGE_GROUPS.length} groups +${SA_GARAGE_ACCOUNTS.length - 1} accounts +${orgJournals} journals +${ACCOUNT_ROLE_VALUES.length} default accounts +${SA_GARAGE_PAYMENT_TERMS.length} payment terms +${SA_GARAGE_TAXES.length} taxes +${orgMethodLines} payment method lines`,
    )
    expect(lines.at(-1)).toMatch(
      /^total: \d+ organization\(s\), \+\d+ groups \+\d+ accounts \+\d+ journals \+\d+ default accounts \+\d+ payment terms \+\d+ taxes \+\d+ payment method lines, 0 failed$/,
    )

    const rows = await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true)`)
      return (await tx.execute(sql`select name from chart_of_accounts where org_id = ${orgId} and code = '1100'`)) as unknown as { name: string }[]
    })
    expect(rows).toEqual([{ name: 'Our Own Debtors' }])
  })
})
