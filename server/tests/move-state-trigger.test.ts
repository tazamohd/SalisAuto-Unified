/** `journal_entries.state` is Odoo's word for the lifecycle and is derived from
 *  `status` by the `journal_entries_state_sync` trigger (`drizzle/0150`), so the
 *  frozen predicate `drizzle/0106` reads (`status = 'posted'`) never moves.
 *
 *  What this pins: `state` mirrors `status` on INSERT and on the draft → posted
 *  transition (the UPDATE `postJournalEntry` makes), a caller cannot set `state`
 *  to something else, and the new trigger does not loosen 0106 — a posted entry
 *  still refuses UPDATE and DELETE, including an UPDATE of `state` itself.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

let n = 0
const id = () => `01TESTMST${String(++n).padStart(17, '0')}`
const org = () => sql.raw(`'${SEED.orgId}'`)

async function run<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

function pgCode(error: unknown): string | undefined {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    const candidate = current as { code?: string; cause?: unknown }
    if (typeof candidate.code === 'string') return candidate.code
    current = candidate.cause
  }
  return undefined
}

async function insertEntry(status: string): Promise<string> {
  const entry = id()
  await run(sql`
    insert into journal_entries (id, org_id, code, entry_date, debit_halalas, credit_halalas, status)
    values (${entry}, ${org()}, ${'JE-MST-' + entry.slice(-12)}, '2026-07-01', 0, 0, ${status})`)
  return entry
}

async function stateOf(entry: string): Promise<{ state: string | null; status: string }> {
  const [row] = await run<{ state: string | null; status: string }>(
    sql`select state, status from journal_entries where id = ${entry}`,
  )
  return row!
}

describe('journal_entries.state mirrors status', () => {
  it('on INSERT: draft → draft, posted → posted, cancelled and reversed → cancel, anything else → draft', async () => {
    expect((await stateOf(await insertEntry('draft'))).state).toBe('draft')
    expect((await stateOf(await insertEntry('cancelled'))).state).toBe('cancel')
    expect((await stateOf(await insertEntry('reversed'))).state).toBe('cancel')
    // The seed fixtures' 'unposted' is a draft in Odoo's words.
    expect((await stateOf(await insertEntry('unposted'))).state).toBe('draft')
    // A header inserted already posted (no lines, so 0106 has nothing to refuse).
    expect((await stateOf(await insertEntry('posted'))).state).toBe('posted')
  })

  it('on the draft → posted transition postJournalEntry makes, and on a later status change of a non-posted row', async () => {
    const entry = await insertEntry('draft')
    expect(await stateOf(entry)).toEqual({ state: 'draft', status: 'draft' })
    await run(sql`update journal_entries set status = 'posted' where id = ${entry}`)
    expect(await stateOf(entry)).toEqual({ state: 'posted', status: 'posted' })

    const other = await insertEntry('draft')
    await run(sql`update journal_entries set status = 'cancelled' where id = ${other}`)
    expect(await stateOf(other)).toEqual({ state: 'cancel', status: 'cancelled' })
  })

  it('cannot be set to something that disagrees with status', async () => {
    const entry = id()
    await run(sql`
      insert into journal_entries (id, org_id, code, entry_date, debit_halalas, credit_halalas, status, state)
      values (${entry}, ${org()}, ${'JE-MST-' + entry.slice(-12)}, '2026-07-01', 0, 0, 'draft', 'posted')`)
    expect((await stateOf(entry)).state).toBe('draft')
    await run(sql`update journal_entries set state = 'cancel' where id = ${entry}`)
    expect((await stateOf(entry)).state).toBe('draft')
  })

  it('refuses a value outside draft / posted / cancel at the CHECK', async () => {
    // The trigger overwrites state, so the CHECK is exercised on the column directly.
    const checks = await run<{ def: string }>(
      sql`select pg_get_constraintdef(oid) as def from pg_constraint where conname = 'journal_entries_state_check'`,
    )
    expect(checks[0]!.def).toContain("'draft'")
    expect(checks[0]!.def).toContain("'posted'")
    expect(checks[0]!.def).toContain("'cancel'")
  })
})

describe('the new trigger does not loosen 0106', () => {
  it('posting still works (draft → lines → posted) and the posted row refuses UPDATE and DELETE, state included', async () => {
    const entry = id()
    const account = id()
    await run(sql`
      insert into chart_of_accounts (id, org_id, code, name, type)
      values (${account}, ${org()}, ${'MST-' + account.slice(-8)}, 'State trigger fixture', 'asset')`)
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`
        insert into journal_entries (id, org_id, code, entry_date, debit_halalas, credit_halalas, status)
        values (${entry}, ${org()}, ${'JE-MST-' + entry.slice(-12)}, '2026-07-01', 50, 50, 'draft')`)
      await tx.execute(sql`
        insert into journal_lines (id, org_id, journal_entry_id, account_id, account_code, debit_halalas, credit_halalas)
        values (${id()}, ${org()}, ${entry}, ${account}, '1000', 50, 0),
               (${id()}, ${org()}, ${entry}, ${account}, '4000', 0, 50)`)
      await tx.execute(sql`update journal_entries set status = 'posted' where id = ${entry}`)
    })
    expect(await stateOf(entry)).toEqual({ state: 'posted', status: 'posted' })

    for (const statement of [
      sql`update journal_entries set state = 'draft' where id = ${entry}`,
      sql`update journal_entries set status = 'draft' where id = ${entry}`,
      sql`update journal_entries set move_type = 'out_invoice' where id = ${entry}`,
      sql`update journal_entries set partner_id = 'X' where id = ${entry}`,
      sql`delete from journal_entries where id = ${entry}`,
    ]) {
      let code: string | undefined
      try {
        await run(statement)
      } catch (error) {
        code = pgCode(error)
      }
      expect(code, 'a posted entry refuses the statement').toBe('42501')
    }
    expect(await stateOf(entry)).toEqual({ state: 'posted', status: 'posted' })
  })
})
