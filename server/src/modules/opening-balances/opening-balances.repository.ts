/** Opening balances: every query behind reading a tenant's chart, its opening
 *  journal entry and that entry's lines.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read names the
 *  organization, as the route always did. Posting the entry itself goes
 *  through `postJournalEntry`, not through here.
 */
import { and, asc, eq, isNull } from 'drizzle-orm'
import { chartOfAccounts, journalEntries, journalLines } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export interface AccountRow {
  code: string
  name: string
  type: string
  balanceHalalas: number
}

export type JournalEntryRow = typeof journalEntries.$inferSelect

/** The live chart, in code order, with each account's running balance. */
export async function listChart(tx: Tx, orgId: string): Promise<AccountRow[]> {
  return tx
    .select({
      code: chartOfAccounts.code,
      name: chartOfAccounts.name,
      type: chartOfAccounts.type,
      balanceHalalas: chartOfAccounts.balanceHalalas,
    })
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.orgId, orgId), isNull(chartOfAccounts.deletedAt)))
    .orderBy(asc(chartOfAccounts.code))
}

/** The tenant's live entry carrying `source`, whole. */
export async function findEntryBySource(tx: Tx, orgId: string, source: string): Promise<JournalEntryRow | undefined> {
  const [entry] = await tx
    .select()
    .from(journalEntries)
    .where(and(eq(journalEntries.orgId, orgId), eq(journalEntries.source, source), isNull(journalEntries.deletedAt)))
    .limit(1)
  return entry
}

/** The same lookup, reading only what the "already open" refusal names. */
export async function findEntryRefBySource(
  tx: Tx,
  orgId: string,
  source: string,
): Promise<{ id: string; code: string } | undefined> {
  const [existing] = await tx
    .select({ id: journalEntries.id, code: journalEntries.code })
    .from(journalEntries)
    .where(and(eq(journalEntries.orgId, orgId), eq(journalEntries.source, source), isNull(journalEntries.deletedAt)))
    .limit(1)
  return existing
}

/** One entry's lines in their stored order, each with its account's name and
 *  type (null when the account is gone). */
export function listEntryLines(tx: Tx, orgId: string, entryId: string) {
  return tx
    .select({
      accountCode: journalLines.accountCode,
      debitHalalas: journalLines.debitHalalas,
      creditHalalas: journalLines.creditHalalas,
      narration: journalLines.narration,
      accountName: chartOfAccounts.name,
      accountType: chartOfAccounts.type,
    })
    .from(journalLines)
    .leftJoin(chartOfAccounts, eq(chartOfAccounts.id, journalLines.accountId))
    .where(and(eq(journalLines.orgId, orgId), eq(journalLines.journalEntryId, entryId)))
    .orderBy(asc(journalLines.sort))
}
