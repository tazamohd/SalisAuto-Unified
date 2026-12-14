/** What "issued" and "paid" mean for a job card's invoices.
 *
 *  The stage gates (`modules/stage-gates/stage-gates.service.ts`), the gate pass and the shared
 *  vehicle history all count invoices; they read the rule from here so they
 *  cannot drift apart, and so none of them has to import a route file. */
import { and, eq, isNotNull, isNull, notInArray, sql } from 'drizzle-orm'
import { invoices } from '../db/schema'
import type { Tx } from '../db/tenant'

/** Invoice statuses that do not count as an issued invoice for the card.
 *  Exported so anything that shows or counts "issued" invoices — the gates,
 *  the gate pass, the shared vehicle history — means the same thing by it. */
export const NOT_ISSUED = ['draft', 'cancelled', 'rejected', 'credited'] as const

/** The card's issued invoices, and how many of them are not paid in full.
 *  One count for the invoiced/closed gates and for the gate pass (D-221), so
 *  "paid" cannot mean one thing at the barrier and another at closing. */
export async function jobInvoiceSettlement(
  tx: Tx,
  jobCardId: string,
): Promise<{ issuedInvoices: number; unpaidInvoices: number }> {
  const [row] = await tx
    .select({
      issued: sql<string>`count(*)`,
      /* Finance F1-07: an invoice settled in Accounting (a payment matched
       * against it there) is paid by its move's payment state even though
       * its own status is the counter's. */
      unpaid: sql<string>`count(*) filter (where ${invoices.status} <> 'paid' and not exists (
        select 1 from journal_entries e
          join journal_entry_payment_state ps on ps.journal_entry_id = e.id
         where e.source = 'invoice' and e.source_id = ${invoices.id} and e.deleted_at is null
           and ps.payment_state in ('paid', 'in_payment')))`,
    })
    .from(invoices)
    .where(
      and(
        eq(invoices.jobCardId, jobCardId),
        isNotNull(invoices.issuedAt),
        notInArray(invoices.status, [...NOT_ISSUED]),
        isNull(invoices.deletedAt),
      ),
    )
  return { issuedInvoices: Number(row?.issued ?? 0), unpaidInvoices: Number(row?.unpaid ?? 0) }
}
