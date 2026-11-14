/** Bank statement lines (F-028) — the bank side of a reconciliation.
 *
 *  One row per line on an imported statement, so BankReconciliation can match
 *  the recorded receipts against what the bank actually shows. Read-only across
 *  the wire; the only write is the `match` action, which links a line to a book
 *  entry. Money is integer halalas.
 */
import { z } from 'zod'
import { ulid } from '../primitives'
import { appRow } from './common'
import { bankMatchKind } from './bank-reconciliation'

/** Reconciling a statement line to a book entry.
 *
 *  All three references are optional — a line can be flagged reconciled
 *  without naming any book entry, which is what a bank fee nobody has posted
 *  yet looks like — and nothing else is accepted, so the action cannot smuggle
 *  a change to the amount or the tenant.
 *
 *  `accountPaymentId` and `journalEntryId` arrived with finance F2-10
 *  (`drizzle/0159`), because Phase 1 made two book-side rows real that have no
 *  receipt and never will: an `account_payments` payment on account, and a
 *  manual journal entry (a bank fee, an internal transfer). **At
 *  most one** may be given: a line is one movement, and naming two book
 *  entries for it is never an intention. The database holds the same rule as
 *  `bank_statements_one_book_side_check`, so a second way in could not break
 *  it either. */
export const bankStatementMatch = z
  .object({
    receiptId: ulid.optional(),
    accountPaymentId: ulid.optional(),
    journalEntryId: ulid.optional(),
  })
  .strict()
  .refine(
    (value) =>
      [value.receiptId, value.accountPaymentId, value.journalEntryId].filter((id) => id !== undefined).length <= 1,
    {
      message:
        'A statement line matches one book entry. Name a receipt, a payment or a journal entry — not two.',
      path: ['accountPaymentId'],
    },
  )

export type BankStatementMatch = z.infer<typeof bankStatementMatch>

export const bankStatementRow = appRow({
  date: z.string(),
  description: z.string(),
  reference: z.string(),
  account: z.string(),
  amount: z.string(),
  amountHalalas: z.number().int(),
  direction: z.enum(['credit', 'debit']),
  matched: z.boolean(),
  matchedReceiptId: z.string().nullable(),
  /** The other two book-side targets (`drizzle/0159`). At most one of the
   *  three is non-null; which one it is *is* the match kind, which is why
   *  `matchKind` is derived on presentation rather than stored. */
  matchedAccountPaymentId: z.string().nullable(),
  matchedJournalEntryId: z.string().nullable(),
  matchKind: bankMatchKind,
})

export type BankStatementRow = z.infer<typeof bankStatementRow>
