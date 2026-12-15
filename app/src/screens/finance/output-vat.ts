import type { RowOf } from '@/data/useCollection'

/** The output-VAT list on Tax Management: which invoices it holds, how each is
 *  dated, and the CSV it exports.
 *
 *  The list is the VAT return's own population. `GET /accounting/tax/return`
 *  reports output VAT over the issued sale invoices whose tax point — the day
 *  each was issued, read in Riyadh — falls in the chosen period. A list that
 *  holds other rows, or dates these differently, disagrees with the figures
 *  shown above it for the same period, which is what audit RAC11 found: it
 *  listed every invoice that was not a draft, and printed a due date for any
 *  row that had no issue date. */

type Invoice = RowOf<'invoices'>

/** The column `GET /invoices` serves beside the fixture row's shape, and the
 *  one this list dates by. Absent on a fixture row, which is why the app's row
 *  type does not declare it. */
type InvoiceWithIssueDate = Invoice & { issuedAt?: string | null }

/** The invoice statuses that carry output VAT: every issued sale invoice.
 *  This is the tax return's own population — the server's `invoiceOutputVat`
 *  counts every status but `draft`, `cancelled`, `pending_clearance` and
 *  `rejected`. A draft has charged nothing; a cancelled one un-charged it; one
 *  awaiting or refused by ZATCA is not yet a tax document. A credited invoice
 *  stays, because its VAT was charged and the credit note that reverses it is
 *  reported in its own period. An allow-list on purpose: a status this build
 *  does not recognise is left out of a filing list, never filed by default. */
export const ISSUED_INVOICE_STATUSES: ReadonlySet<string> = new Set([
  'unpaid',
  'partial',
  'paid',
  'overdue',
  'credited',
])

/** Output VAT is charged on an issued invoice; nothing else has committed a
 *  tax figure to anyone. */
export function carriesOutputVat(status: string): boolean {
  return ISSUED_INVOICE_STATUSES.has(status)
}

/** A calendar day in the workshop's own time zone. The server reads a tax
 *  point as a Riyadh day, so this list does too: an invoice issued at 22:30Z
 *  on 30 June is a 1 July supply, and the browser's own zone is not the
 *  garage's. */
const RIYADH_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' })

/** The issue date of an invoice — its tax point — as a Riyadh `YYYY-MM-DD`, or
 *  null when the row carries none.
 *
 *  Deliberately never the due date and never the creation date. The due date is
 *  when the customer should pay; a return that reports either is filed on the
 *  wrong period. An issued invoice with no issue date shows an em dash and
 *  says so, rather than borrowing a date that looks right. */
export function issuedDay(invoice: InvoiceWithIssueDate): string | null {
  const iso = invoice.issuedAt
  if (typeof iso !== 'string' || !iso) return null
  const at = new Date(iso)
  return Number.isNaN(at.getTime()) ? null : RIYADH_DAY.format(at)
}

/** Whether a Riyadh issue day falls inside the chosen range. With no bound,
 *  every issued invoice is in. With either bound set, an invoice that has no
 *  issue date is out — the tax return's own rule, under which an undated row
 *  falls outside any dated period — so the list never holds a row the period's
 *  figures left out. */
export function inIssuedRange(day: string | null, from: string, to: string): boolean {
  if (!from && !to) return true
  if (!day) return false
  if (from && day < from) return false
  if (to && day > to) return false
  return true
}

/** The invoices the output-VAT list shows: the issued sale invoices whose
 *  id or customer matches the search text and whose issue day falls in the
 *  chosen range. The order is the server's. */
export function outputVatRows(
  invoices: readonly Invoice[],
  filter: { query: string; from: string; to: string },
): Invoice[] {
  const needle = filter.query.trim().toLowerCase()
  return invoices
    .filter((invoice) => carriesOutputVat(invoice.status))
    .filter((invoice) =>
      needle ? [invoice.id, invoice.cust].some((v) => String(v).toLowerCase().includes(needle)) : true,
    )
    .filter((invoice) => inIssuedRange(issuedDay(invoice), filter.from, filter.to))
}
