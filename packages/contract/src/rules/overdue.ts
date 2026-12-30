import { INVOICE_PAYABLE_STATUSES } from '../entities/invoice'

/** The one overdue rule, and the day it is counted in.
 *
 *  "Is this invoice late?" had two answers, and they disagreed. The invoice
 *  row carries a status, and `overdue` is one of them — but it is written by
 *  an ageing job that does not exist yet (`entities/invoice.ts`: "to overdue
 *  is reserved for an ageing job. No route performs it yet"). So an invoice
 *  that passed its due date last night is still `unpaid` until something
 *  flips it, and a board that filtered on the stored status said it was not
 *  late on the day it was.
 *
 *  So lateness is a **fact about a date**, not a status somebody remembered
 *  to write: the due date has passed and the invoice can still be paid. And
 *  it is counted in the organization's own calendar — the zone it chose
 *  (`org_settings.timezone`), which the server counts the same way
 *  (`orgTimeZone` in `server/src/db/org-timezone.ts`).
 *
 *  The day is the caller's to pass, as a plain `YYYY-MM-DD`: the rule asks
 *  about days and never about instants, so the caller reads it with the
 *  contract's own calendar rules (`rules/calendar.ts`) — the one reading of
 *  a day the whole product shares. This module used to carry a second copy
 *  of that reading, hard-coded to Asia/Riyadh, and a copy is a second
 *  answer to the same question.
 *
 *  One rule, in the contract, so the two halves cannot drift: the screen's
 *  badge and its filter ask the same question the server will ask when the
 *  ageing job lands.
 */

/** Whether a date has passed.
 *
 *  Both dates are plain `YYYY-MM-DD` calendar days, so the comparison is
 *  the comparison: no clock, no instant, and no day that is out of step
 *  with the reader's own zone. A day that has not passed is not late, and a
 *  day that passes today is not late either — it is due today. */
export function isPastDue(dueDate: string, today: string): boolean {
  return dueDate < today
}

/** Whether an invoice is late.
 *
 *  Late means two things together: the due date has passed, and the invoice
 *  can still be paid. A draft is not money yet, a cancelled or credited
 *  invoice is finished, and a paid one is not owed — so none of them is
 *  late.
 *
 *  An invoice the ageing job has already marked `overdue` is late whatever
 *  the dates say: the job looked, and the board does not argue with it.
 *
 *  A row with no due date is not late — there is nothing for it to be late
 *  against, and a figure invented from a missing date is a lie. */
export function isInvoiceOverdue(args: {
  dueDate: string | null | undefined
  status: string
  today: string
}): boolean {
  if (args.status === 'overdue') return true
  if (!args.dueDate) return false
  if (!(INVOICE_PAYABLE_STATUSES as readonly string[]).includes(args.status)) return false
  return isPastDue(args.dueDate, args.today)
}

/** Why an invoice may not be written or issued with this due date, or null
 *  when it may.
 *
 *  An invoice is always dated the day it is issued (the ZATCA tax point), and
 *  that is never earlier than today. So a due date before `invoiceDate` (today
 *  on the organization's calendar) is a due date before the issue date: the
 *  customer would owe the money before being billed, and the receivable would
 *  enter the ledger already aged. Due today is allowed; a cash sale is.
 *
 *  One rule for every way in: the form, `POST /invoices`, an edit of a draft,
 *  an invoice raised from an estimate, and issuing a draft that was saved long
 *  enough ago for its date to have gone by. The server refuses; it never moves
 *  the date itself, because the date is what was agreed with the customer. */
export function checkInvoiceDueDate(args: {
  dueDate: string
  invoiceDate: string
}): { message: string; messages: { en: string; ar: string } } | null {
  if (args.dueDate >= args.invoiceDate) return null
  const en = `The due date ${args.dueDate} is before the invoice date ${args.invoiceDate}. Choose ${args.invoiceDate} or a later day.`
  const ar = `تاريخ الاستحقاق ${args.dueDate} يسبق تاريخ الفاتورة ${args.invoiceDate}. اختر ${args.invoiceDate} أو يوماً بعده.`
  return { message: en, messages: { en, ar } }
}
