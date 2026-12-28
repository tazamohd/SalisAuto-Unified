import type { InvoiceStatus } from '@contract'

/** Every invoice status the contract defines (`invoiceStatus`) → its label,
 *  an English source string for `t()`.
 *
 *  Spelled out per status rather than built from the value, so each label is a
 *  dictionary key with its own Arabic and a raw server value is never passed
 *  to `t()`. */
export const INVOICE_STATUS_LABEL: Readonly<Record<InvoiceStatus, string>> = {
  draft: 'Draft',
  pending_clearance: 'Pending clearance',
  rejected: 'Rejected',
  unpaid: 'Unpaid',
  partial: 'Partial',
  paid: 'Paid',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
  /* Not "Credited": that key is the credited amount on a totals line, and its
   * Arabic is a noun for money. */
  credited: 'Credited in full',
}

/** The label for a status as the server sent it. An empty or unrecognised
 *  value reads as "Unknown status" — never the raw string, which has no Arabic. */
export function invoiceStatusLabel(status: string | null | undefined): string {
  if (status && Object.hasOwn(INVOICE_STATUS_LABEL, status)) return INVOICE_STATUS_LABEL[status as InvoiceStatus]
  return 'Unknown status'
}

/** Whether an invoice is late, as the server answered it on the row
 *  (`overdue`: the contract's one rule on the workshop's own day). The stored
 *  status is not that answer: nothing moves it when a due date goes by. It is
 *  read only for a fixture row, which carries no such column. */
export function invoiceIsLate(invoice: { status: string }): boolean {
  return (invoice as { overdue?: boolean }).overdue ?? invoice.status === 'overdue'
}

/** An invoice's standing in one word, for a place with room for one chip: late
 *  when the server says so, else its status. `status` picks the tone. */
export function invoiceStanding(invoice: { status: string }): { status: string; label: string } {
  const status = invoiceIsLate(invoice) ? 'overdue' : invoice.status
  return { status, label: invoiceStatusLabel(status) }
}

/** The code of the invoice this one repeats, while both still bill one job
 *  card; null for every other row. */
export function duplicateOfInvoice(invoice: object): string | null {
  return (invoice as { duplicateOf?: string | null }).duplicateOf ?? null
}
