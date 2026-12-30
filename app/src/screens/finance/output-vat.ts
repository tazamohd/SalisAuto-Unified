import { num, toCsv } from '@/lib/csv'
import type { RowOf } from '@/data/useCollection'
import { fromHalalas, invoiceMoney } from './money'
import { invoiceStatusLabel } from './invoice-status'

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

/* ------------------------------------------------------------------ the CSV */

/** The figures of a filing period exactly as `GET /accounting/tax/return`
 *  computed them. */
export interface VatReturnFigures {
  range: { from: string | null; to: string | null }
  outputVatHalalas: number
  /** `recorded` once supplier bills carry a VAT split. Until then the two
   *  figures below are null rather than a zero that would read as "nothing to
   *  reclaim". */
  inputVatStatus?: 'not_recorded' | 'recorded'
  inputVatHalalas: number | null
  netVatPayableHalalas: number | null
}

export interface VatReturnCsvInput {
  /** Every issued invoice of the chosen period. The export is not narrowed by
   *  the screen's search box, so its rows cover the same invoices as the
   *  figures below them. */
  rows: readonly Invoice[]
  /** The rate the VAT column is labelled with, e.g. `15.00`. */
  vatPercent: string
  /** The server's return for the same period, or null when it is not in hand
   *  (a build with no API). */
  taxReturn: VatReturnFigures | null
}

const DETAIL_HEADERS = (vatPercent: string): string[] => [
  'Invoice',
  'Customer',
  'Issued',
  'Status',
  'Net (SAR)',
  `VAT ${vatPercent}% (SAR)`,
  'Total (SAR)',
]

const RETURN_HEADERS: string[] = [
  'VAT return',
  'From',
  'To',
  'Output VAT (SAR)',
  'Input VAT (SAR)',
  'Net VAT payable (SAR)',
]

/** Integer halalas as a SAR decimal with exactly two places. One division, at
 *  the edge of the document. A figure, so a negative amount keeps its sign and
 *  the spreadsheet reads it as a number and not as a formula. */
const sar = (halalas: number): string => fromHalalas(halalas).toFixed(2)

/** The VAT return as one CSV document: the period's issued invoices, then the
 *  period's three figures — output VAT, input VAT and the net payable.
 *
 *  The three figures are the server's, copied. They are never a sum of the rows
 *  above them: the rows hold sale invoices alone — no supplier bill, and no
 *  debit or credit note — while the return counts all three. A total added up
 *  here would be a different number wearing
 *  the same name, which is the one thing a filing must not contain.
 *
 *  Where the server has not recorded input VAT, those two cells are left empty
 *  rather than written as zero: nothing to reclaim is a finding, and an empty
 *  cell does not claim it.
 *
 *  With no return in hand there is no second section at all, so a document
 *  never carries figures this build did not compute. */
export function vatReturnCsv({ rows, vatPercent, taxReturn }: VatReturnCsvInput): string {
  const detail = toCsv(
    DETAIL_HEADERS(vatPercent),
    rows.map((invoice) => {
      const money = invoiceMoney(invoice)
      const net = money.subtotalHalalas - money.discountHalalas
      return [
        invoice.id,
        invoice.cust,
        issuedDay(invoice) ?? '',
        invoiceStatusLabel(invoice.status),
        money.fromServer ? num(sar(net)) : '',
        money.fromServer ? num(sar(money.taxHalalas)) : '',
        num(sar(money.totalHalalas)),
      ]
    }),
  )
  if (!taxReturn) return detail

  const inputRecorded = taxReturn.inputVatStatus === 'recorded'
  const totals = toCsv(RETURN_HEADERS, [
    [
      'Period totals computed by the server',
      taxReturn.range.from ?? '',
      taxReturn.range.to ?? '',
      num(sar(taxReturn.outputVatHalalas)),
      inputRecorded && taxReturn.inputVatHalalas !== null ? num(sar(taxReturn.inputVatHalalas)) : '',
      inputRecorded && taxReturn.netVatPayableHalalas !== null ? num(sar(taxReturn.netVatPayableHalalas)) : '',
    ],
  ])
  return `${detail}\r\n\r\n${totals}`
}
