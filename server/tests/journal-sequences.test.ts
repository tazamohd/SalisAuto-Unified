/** Gapless entry numbers per journal and year (finance F1-03).
 *
 *  Odoo numbers a journal's entries `INV/2026/00001`, `INV/2026/00002` … with
 *  no gaps; here the `journal_sequences` row is advanced inside the posting's
 *  own transaction. Proven against PostgreSQL:
 *
 *   - two postings racing in two concurrent `withTenant` transactions get
 *     consecutive numbers — on a fresh organization, so the race also goes
 *     through the on-demand template seed both of them trigger;
 *   - a posting that rolls back gives its number back;
 *   - another organization starts at 00001;
 *   - a new year starts at 00001, and the old year carries on where it was.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { postJournalEntry } from '../src/accounting/posting'
import { systemPrincipal, withTenant, type Principal } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** A new organization with one main branch and no books at all. */
async function freshOrg(name: string): Promise<{ orgId: string; branchId: string }> {
  const orgId = ulid()
  const branchId = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status)
      values (${orgId}, ${name}, ${`seq-${orgId.toLowerCase()}`}, 'garage', 'starter', 'active')`)
    await tx.execute(sql`insert into branches (id, org_id, branch_id, name, is_main)
      values (${branchId}, ${orgId}, ${branchId}, 'Main', true)`)
  })
  return { orgId, branchId }
}

function sale(entryDate: string, amount = 115_00) {
  return {
    journal: 'INV',
    entryDate,
    ref: null,
    narration: 'sequence test',
    source: 'test',
    sourceId: ulid(),
    lines: [
      { role: 'receivableIndividual' as const, debitHalalas: amount },
      { role: 'incomeLabour' as const, creditHalalas: 100_00 },
      { role: 'outputVat' as const, creditHalalas: amount - 100_00 },
    ],
  }
}

async function postAs(principal: Principal, entryDate: string): Promise<string> {
  return withTenant(harness.handle.db, principal, async (tx) => {
    const id = await postJournalEntry(tx, principal, sale(entryDate))
    const [row] = (await tx.execute(sql`select code from journal_entries where id = ${id}`)) as unknown as { code: string }[]
    return row!.code
  })
}

describe('journal sequences', () => {
  let principal: Principal

  beforeAll(async () => {
    const { orgId } = await freshOrg('Sequence Garage')
    principal = systemPrincipal(orgId, SEED.systemUserId)
  })

  it('numbers two concurrent postings on INV consecutively, with no gap', async () => {
    const codes = await Promise.all([postAs(principal, '2026-03-01'), postAs(principal, '2026-03-01')])
    expect(codes.sort()).toEqual(['INV/2026/00001', 'INV/2026/00002'])
  })

  it('gives a rolled-back posting’s number back', async () => {
    await expect(
      withTenant(harness.handle.db, principal, async (tx) => {
        await postJournalEntry(tx, principal, sale('2026-03-02'))
        throw new Error('roll back')
      }),
    ).rejects.toThrow('roll back')
    expect(await postAs(principal, '2026-03-02')).toBe('INV/2026/00003')
  })

  it('starts another organization at 00001', async () => {
    const { orgId } = await freshOrg('Second Sequence Garage')
    expect(await postAs(systemPrincipal(orgId, SEED.systemUserId), '2026-04-01')).toBe('INV/2026/00001')
  })

  it('starts a new year at 00001 and carries the old one on', async () => {
    expect(await postAs(principal, '2027-01-02')).toBe('INV/2027/00001')
    expect(await postAs(principal, '2026-12-31')).toBe('INV/2026/00004')
    expect(await postAs(principal, '2027-01-03')).toBe('INV/2027/00002')
  })

  it('writes the journal on the entry and keeps one counter row per journal and year', async () => {
    const rows = await withAuthPlane(harness.handle.db, async (tx) =>
      (await tx.execute(sql`
        select s.year, s.next_number, j.code
          from journal_sequences s join account_journals j on j.id = s.journal_id and j.org_id = s.org_id
         where s.org_id = ${principal.orgId}
         order by s.year`)) as unknown as { year: number; next_number: number; code: string }[],
    )
    expect(rows).toEqual([
      { year: 2026, next_number: 5, code: 'INV' },
      { year: 2027, next_number: 3, code: 'INV' },
    ])
    const [unlinked] = await withAuthPlane(harness.handle.db, async (tx) =>
      (await tx.execute(sql`
        select count(*)::int as n from journal_entries
         where org_id = ${principal.orgId} and (journal_id is null or code not like 'INV/%')`)) as unknown as { n: number }[],
    )
    expect(unlinked!.n).toBe(0)
  })
})
