/** Ledger: every query behind manual journal entries, their reversal, and
 *  locking or reopening a fiscal period.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The posting itself goes
 *  through `postJournalEntry` and the period gate through `accounting/periods`;
 *  this file holds only the reads and the one upsert the ledger routes make
 *  themselves.
 */
import { and, asc, eq, inArray, isNull, lt, sql } from 'drizzle-orm'
import { accountJournals, chartOfAccounts, fiscalPeriods, journalEntries, journalLines } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EntryRow = typeof journalEntries.$inferSelect
export type LineRow = typeof journalLines.$inferSelect
export type FiscalPeriodRow = typeof fiscalPeriods.$inferSelect

/* ──────────────────────────────────────────────────────────── entries */

/** An entry by id or by code (`MISC/2026/00001`), live rows only, in the
 *  caller's tenant — RLS makes another organization's entry invisible, so the
 *  service answers it with a 404, never a 403. A journal code carries slashes,
 *  so a caller naming an entry by code must percent-encode it to keep it one
 *  path segment. */
export async function findEntry(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<EntryRow | undefined> {
  const base = tx
    .select()
    .from(journalEntries)
    .where(
      and(
        isNull(journalEntries.deletedAt),
        sql`(${journalEntries.id} = ${ref} or ${journalEntries.code} = ${ref})`,
      ),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  return rows[0]
}

export function listLines(tx: Tx, entryId: string): Promise<LineRow[]> {
  return tx
    .select()
    .from(journalLines)
    .where(and(eq(journalLines.journalEntryId, entryId), isNull(journalLines.deletedAt)))
    .orderBy(asc(journalLines.sort))
}

/** The bank and cash accounts (`asset_cash`) this entry took money out of, net,
 *  that now stand below zero. */
export function listOverdrawnCashAccounts(
  tx: Tx,
  entryId: string,
): Promise<{ code: string; name: string; nameAr: string | null; balanceHalalas: number }[]> {
  return tx
    .select({
      code: chartOfAccounts.code,
      name: chartOfAccounts.name,
      nameAr: chartOfAccounts.nameAr,
      balanceHalalas: chartOfAccounts.balanceHalalas,
    })
    .from(journalLines)
    .innerJoin(chartOfAccounts, eq(chartOfAccounts.id, journalLines.accountId))
    .where(
      and(
        eq(journalLines.journalEntryId, entryId),
        eq(chartOfAccounts.accountType, 'asset_cash'),
        lt(chartOfAccounts.balanceHalalas, 0),
      ),
    )
    .groupBy(chartOfAccounts.id)
    .having(sql`sum(${journalLines.debitHalalas}) < sum(${journalLines.creditHalalas})`)
    .orderBy(asc(chartOfAccounts.code))
}

/** The code of the journal with this id — `MISC`, `INV` — when it is live. */
export async function findJournalCode(tx: Tx, journalId: string): Promise<string | undefined> {
  const [row] = await tx
    .select({ code: accountJournals.code })
    .from(accountJournals)
    .where(and(eq(accountJournals.id, journalId), isNull(accountJournals.deletedAt)))
    .limit(1)
  return row?.code
}

/** Code and name of the live accounts holding these codes. */
export function listAccountNames(tx: Tx, codes: readonly string[]): Promise<{ code: string; name: string }[]> {
  return tx
    .select({ code: chartOfAccounts.code, name: chartOfAccounts.name })
    .from(chartOfAccounts)
    .where(and(isNull(chartOfAccounts.deletedAt), inArray(chartOfAccounts.code, [...codes])))
}

/** A live entry that mirrors this one (`reversed_entry_id` = it), whatever its
 *  source. */
export async function findMirrorOf(tx: Tx, originalId: string): Promise<{ code: string } | undefined> {
  const [mirrored] = await tx
    .select({ code: journalEntries.code })
    .from(journalEntries)
    .where(
      and(
        eq(journalEntries.reversedEntryId, originalId),
        isNull(journalEntries.deletedAt),
      ),
    )
    .limit(1)
  return mirrored
}

/* ──────────────────────────────────────────────────────────── periods */

/** Inserts the month's row, or rewrites its state and stamps when the
 *  organization already has one. `ON CONFLICT (org_id, period) DO UPDATE`
 *  against `fiscal_periods_org_period_idx` makes two simultaneous locks of the
 *  same month settle on one row instead of one of them failing on the unique
 *  index. */
export async function upsertFiscalPeriod(
  tx: Tx,
  values: typeof fiscalPeriods.$inferInsert,
  updatedBy: string,
): Promise<FiscalPeriodRow | undefined> {
  const [row] = await tx
    .insert(fiscalPeriods)
    .values(values)
    .onConflictDoUpdate({
      target: [fiscalPeriods.orgId, fiscalPeriods.period],
      set: {
        status: values.status,
        note: values.note,
        lockedAt: values.lockedAt,
        lockedBy: values.lockedBy,
        reopenedAt: values.reopenedAt,
        reopenedBy: values.reopenedBy,
        reopenReason: values.reopenReason,
        deletedAt: null,
        updatedBy,
      },
    })
    .returning()
  return row
}
