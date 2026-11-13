/** Gapless entry numbers per journal and year (finance F1-03, Odoo's
 *  `ir.sequence` on `account.journal`): `INV/2026/00001`, `BILL/2026/00001`.
 *
 *  The counter is a `journal_sequences` row advanced by INSERT … ON CONFLICT
 *  DO UPDATE … RETURNING inside the posting's own `withTenant` transaction —
 *  exactly as `nextDocumentCode` advances `document_sequences`. The row lock
 *  the upsert takes is held to commit, which serialises concurrent postings in
 *  one journal; a rolled-back posting rolls its increment back with it, so the
 *  series has no gaps. The organization is `app_org()`, never an argument, and
 *  the table's RLS is org-only: the number space is the organization's.
 *
 *  LOCK ORDER (`db/document-sequences.ts`): document row → its document
 *  sequence row → chart_of_accounts rows → this journal sequence row. Nothing
 *  takes a document sequence after a journal sequence. */
import { sql } from 'drizzle-orm'
import { journalSequenceCode } from '@salis/contract'
import { journalSequences } from '../db/schema'
import type { Tx } from '../db/tenant'

/** The year an entry is numbered in: its own date's, as Odoo numbers a move by
 *  its accounting date. `entryDate` is `YYYY-MM-DD`. */
export function sequenceYearOf(entryDate: string): number {
  const year = Number(entryDate.slice(0, 4))
  if (!Number.isInteger(year) || year < 2000 || year > 9999) {
    throw new RangeError(`journal sequence: "${entryDate}" has no usable year`)
  }
  return year
}

/** Takes the journal's next number for `year` and returns its printed code. */
export async function nextJournalSequenceCode(
  tx: Tx,
  journal: { id: string; code: string },
  year: number,
): Promise<string> {
  const [row] = await tx
    .insert(journalSequences)
    .values({ orgId: sql`app_org()`, journalId: journal.id, year, nextNumber: 2 })
    .onConflictDoUpdate({
      target: [journalSequences.orgId, journalSequences.journalId, journalSequences.year],
      set: { nextNumber: sql`${journalSequences.nextNumber} + 1`, updatedAt: sql`now()` },
    })
    .returning({ next: journalSequences.nextNumber })
  if (!row) throw new Error(`journal_sequences: no row returned for ${journal.code}/${year}`)
  return journalSequenceCode(journal.code, year, Number(row.next) - 1)
}
